"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/providers/AuthProvider";
import { useSocket, useSocketEvent } from "@/components/providers/SocketProvider";
import { api } from "@/lib/client-api";
import { mapConversation, mapMessage } from "@/shared/mappers";
import type { Conversation, Message } from "@/shared/types";

type Ctx = {
  conversations: Conversation[] | null;
  activeId: string | null;
  reload: () => Promise<void>;
  upsert: (conversation: Conversation) => void;
  remove: (id: string) => void;
  markLocalRead: (id: string) => void;
  /** Người đang gõ theo hội thoại. */
  typing: Record<string, number[]>;
};

const ChatContext = createContext<Ctx | null>(null);

/** Tên hiển thị của hội thoại: tên nhóm, hoặc tên người còn lại trong chat 1-1. */
export function conversationTitle(c: Conversation, viewerId?: number) {
  if (c.isGroup) return c.name || c.members.map((m) => m.fullName).slice(0, 3).join(", ") || "Nhóm";
  const peer = c.members.find((m) => m.userId !== viewerId);
  return peer?.nickname || peer?.fullName || c.name || "Người dùng";
}

export function conversationPeer(c: Conversation, viewerId?: number) {
  return c.isGroup ? null : c.members.find((m) => m.userId !== viewerId) || null;
}

/** Xem trước tin cuối trong danh sách. */
export function messagePreview(m: Pick<Message, "type" | "content" | "isRecalled" | "fileName">) {
  if (m.isRecalled) return "Tin nhắn đã được thu hồi";
  switch (m.type) {
    case "image":
      return "📷 Hình ảnh";
    case "video":
      return "🎬 Video";
    case "file":
      return `📎 ${m.fileName || "Tệp đính kèm"}`;
    case "sticker":
      return "Nhãn dán";
    case "share_post":
      return "Đã chia sẻ một bài viết";
    default:
      return m.content || "Tin nhắn";
  }
}

/**
 * Danh sách hội thoại + realtime. Backend chỉ phát `message:new` vào room của từng hội thoại,
 * nên provider join room của mọi hội thoại (giống mobile) để cập nhật tin cuối và số chưa đọc.
 */
export function ChatProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { socket, connected, refreshUnread } = useSocket();
  const pathname = usePathname();
  const activeId = pathname.startsWith("/messages/") ? decodeURIComponent(pathname.split("/")[2] || "") || null : null;
  const [conversations, setConversations] = useState<Conversation[] | null>(null);
  const [typing, setTyping] = useState<Record<string, number[]>>({});
  const typingTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const activeRef = useRef(activeId);
  useEffect(() => {
    activeRef.current = activeId;
  }, [activeId]);

  const reload = useCallback(async () => {
    try {
      setConversations(await api.conversations());
    } catch {
      setConversations((prev) => prev || []);
    }
  }, []);

  useEffect(() => {
    if (user) void reload();
  }, [user, reload]);

  // Join room mọi hội thoại mỗi khi (re)connect hoặc danh sách đổi.
  const idsKey = (conversations || []).map((c) => c.id).join(",");
  useEffect(() => {
    if (!socket || !connected || !idsKey) return;
    idsKey.split(",").forEach((id) => socket.emit("join-conversation", id));
  }, [socket, connected, idsKey]);

  const upsert = useCallback((conversation: Conversation) => {
    setConversations((prev) => {
      const list = prev || [];
      const existing = list.find((c) => c.id === conversation.id);
      const merged = existing ? { ...existing, ...conversation, unreadCount: conversation.unreadCount ?? existing.unreadCount } : conversation;
      return [merged, ...list.filter((c) => c.id !== conversation.id)];
    });
  }, []);

  const remove = useCallback((id: string) => setConversations((prev) => (prev || []).filter((c) => c.id !== id)), []);
  const markLocalRead = useCallback(
    (id: string) => {
      setConversations((prev) => (prev || []).map((c) => (c.id === id ? { ...c, unreadCount: 0 } : c)));
      refreshUnread();
    },
    [refreshUnread],
  );

  useSocketEvent("message:new", (raw) => {
    const message = mapMessage(raw, user?.id);
    if (!message.conversationId) return;
    setConversations((prev) => {
      const list = prev || [];
      const current = list.find((c) => c.id === message.conversationId);
      if (!current) {
        void reload();
        return list;
      }
      const isMine = message.senderId === user?.id;
      const isActive = activeRef.current === message.conversationId && document.visibilityState === "visible";
      const next: Conversation = {
        ...current,
        lastMessage: `${isMine ? "Bạn: " : current.isGroup ? `${message.senderName}: ` : ""}${messagePreview(message)}`,
        lastMessageAt: message.createdAt,
        unreadCount: isMine || isActive ? 0 : Number(current.unreadCount || 0) + 1,
      };
      return [next, ...list.filter((c) => c.id !== current.id)];
    });
  });

  useSocketEvent("conversation:updated", (payload) => {
    if (!payload?.conversation) return;
    const mapped = mapConversation(payload.conversation);
    setConversations((prev) => {
      const list = prev || [];
      const existing = list.find((c) => c.id === mapped.id);
      if (!existing) return [mapped, ...list];
      // Giữ unreadCount do client đếm (payload luôn trả 0) và tên/tin cuối nếu payload thiếu.
      return list.map((c) =>
        c.id === mapped.id ? { ...c, ...mapped, unreadCount: c.unreadCount, lastMessage: mapped.lastMessage || c.lastMessage, lastMessageAt: mapped.lastMessageAt || c.lastMessageAt } : c,
      );
    });
  });

  useSocketEvent("conversation:members", (payload) => {
    if (payload?.action === "removed" || payload?.action === "left") {
      if (Number(payload.userId) === user?.id) remove(String(payload.conversationId));
      else void reload();
    } else void reload();
  });

  useSocketEvent("message:typing", (payload) => {
    const id = String(payload?.conversationId || "");
    const from = Number(payload?.fromUserId || 0);
    if (!id || !from || from === user?.id) return;
    const key = `${id}:${from}`;
    clearTimeout(typingTimers.current[key]);
    setTyping((prev) => {
      const set = new Set(prev[id] || []);
      if (payload.isTyping) set.add(from);
      else set.delete(from);
      return { ...prev, [id]: [...set] };
    });
    if (payload.isTyping) {
      // Mất sự kiện "ngừng gõ" (mất mạng) → tự xóa sau 6s.
      typingTimers.current[key] = setTimeout(() => {
        setTyping((prev) => ({ ...prev, [id]: (prev[id] || []).filter((u) => u !== from) }));
      }, 6000);
    }
  });

  const value = useMemo<Ctx>(
    () => ({ conversations, activeId, reload, upsert, remove, markLocalRead, typing }),
    [conversations, activeId, reload, upsert, remove, markLocalRead, typing],
  );
  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error("useChat phải nằm trong ChatProvider");
  return ctx;
}
