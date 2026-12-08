"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Avatar, Button, EmptyState, IconButton, Spinner } from "@/components/ui/primitives";
import { Dialog } from "@/components/ui/Dialog";
import { Icon } from "@/components/ui/Icon";
import { useAuth } from "@/components/providers/AuthProvider";
import { useSocket, useSocketEvent } from "@/components/providers/SocketProvider";
import { errorMessage, useToast } from "@/components/providers/ToastProvider";
import { api } from "@/lib/client-api";
import { FEATURES } from "@/lib/features";
import { formatDate } from "@/shared/format";
import { mapMessage } from "@/shared/mappers";
import type { Conversation, Message } from "@/shared/types";
import { conversationPeer, conversationTitle, messagePreview, useChat } from "./ChatProvider";
import { MessageBubble, type BubbleActions } from "./MessageBubble";
import { ChatComposer } from "./ChatComposer";
import { ConversationInfo } from "./ConversationInfo";
import { AiTools } from "./AiTools";

const PAGE = 30;
const GROUP_GAP_MS = 5 * 60 * 1000;

export function ChatPane({ conversationId }: { conversationId: string }) {
  const { user } = useAuth();
  const { onlineUserIds, connected } = useSocket();
  const { conversations, upsert, markLocalRead, typing } = useChat();
  const toast = useToast();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [forwarding, setForwarding] = useState<Message | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const [newBelow, setNewBelow] = useState(0);
  const [aiOpen, setAiOpen] = useState(false);
  const [inject, setInject] = useState<{ text: string; nonce: number } | null>(null);
  const [translations, setTranslations] = useState<Record<string, string>>({});
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const restoreFrom = useRef<number | null>(null);
  const readTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const viewerId = user?.id;

  // Dữ liệu hội thoại: ưu tiên bản mới nhất trong danh sách (cập nhật realtime).
  const fromList = conversations?.find((c) => c.id === conversationId);
  const conv = fromList ? { ...conversation, ...fromList, members: fromList.members.length ? fromList.members : conversation?.members || [] } : conversation;

  const loadConversation = useCallback(async () => {
    try {
      const c = await api.conversation(conversationId);
      setConversation(c);
      upsert({ ...c, unreadCount: 0 });
    } catch (e) {
      setError(errorMessage(e, "Không mở được cuộc trò chuyện"));
    }
  }, [conversationId, upsert]);

  const scheduleRead = useCallback(
    (list: Message[]) => {
      const last = [...list].reverse().find((m) => m.senderId !== viewerId);
      if (!last || document.visibilityState !== "visible") return;
      if (readTimer.current) clearTimeout(readTimer.current);
      readTimer.current = setTimeout(() => {
        void api.markRead(conversationId, last.id).catch(() => undefined);
        markLocalRead(conversationId);
      }, 400);
    },
    [conversationId, viewerId, markLocalRead],
  );

  useEffect(() => {
    let cancelled = false;
    void loadConversation();
    api
      .messages(conversationId, { limit: PAGE }, viewerId)
      .then((list) => {
        if (cancelled) return;
        setMessages(list);
        setHasMore(list.length >= PAGE);
        stickToBottom.current = true;
        scheduleRead(list);
      })
      .catch((e) => !cancelled && setError(errorMessage(e, "Không tải được tin nhắn")));
    return () => {
      cancelled = true;
      if (readTimer.current) clearTimeout(readTimer.current);
    };
  }, [conversationId, viewerId, loadConversation, scheduleRead]);

  // Giữ vị trí cuộn: tải tin cũ → giữ nguyên chỗ đang đọc; tin mới → kéo xuống nếu đang ở cuối.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || !messages) return;
    if (restoreFrom.current !== null) {
      el.scrollTop = el.scrollHeight - restoreFrom.current;
      restoreFrom.current = null;
    } else if (stickToBottom.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  const loadOlder = async () => {
    if (!messages?.length || loadingOlder || !hasMore) return;
    setLoadingOlder(true);
    try {
      const older = await api.messages(conversationId, { beforeId: messages[0].id, limit: PAGE }, viewerId);
      restoreFrom.current = (scrollRef.current?.scrollHeight || 0) - (scrollRef.current?.scrollTop || 0);
      setMessages((prev) => [...older.filter((m) => !(prev || []).some((p) => p.id === m.id)), ...(prev || [])]);
      setHasMore(older.length >= PAGE);
    } catch (e) {
      toast.show(errorMessage(e), "error");
    } finally {
      setLoadingOlder(false);
    }
  };

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    if (stickToBottom.current) setNewBelow(0);
    if (el.scrollTop < 80) void loadOlder();
  };

  const replaceMessage = (next: Message) => setMessages((prev) => (prev || []).map((m) => (m.id === next.id ? next : m)));
  const appendMessage = (m: Message) => {
    setMessages((prev) => {
      if ((prev || []).some((p) => p.id === m.id)) return prev;
      return [...(prev || []), m];
    });
  };

  // ── Realtime ─────────────────────────────────────────
  const mine = (payload: any) => String(payload?.conversationId || payload?.message?.conversationId || "") === conversationId;
  useSocketEvent("message:new", (raw) => {
    if (!mine(raw)) return;
    const m = mapMessage(raw, viewerId);
    if (m.senderId !== viewerId && !stickToBottom.current) setNewBelow((n) => n + 1);
    appendMessage(m);
    if (m.senderId !== viewerId) scheduleRead([m]);
  });
  useSocketEvent("message:updated", (p) => mine(p) && p.message && replaceMessage(mapMessage(p.message, viewerId)));
  useSocketEvent("message:reaction", (p) => mine(p) && p.message && replaceMessage(mapMessage(p.message, viewerId)));
  useSocketEvent("message:deleted", (p) => {
    if (!mine(p)) return;
    setMessages((prev) => {
      const target = (prev || []).find((m) => m.id === String(p.messageId));
      // Tự xóa phía mình, hoặc bị kiểm duyệt gỡ (người xóa không phải người gửi) → ẩn khỏi danh sách.
      if (!target || Number(p.deletedBy) === viewerId || Number(p.deletedBy) !== target.senderId) return (prev || []).filter((m) => m.id !== String(p.messageId));
      return prev;
    });
  });
  useSocketEvent("message:seen", (p) => {
    if (!mine(p) || Number(p.userId) === viewerId) return;
    setMessages((prev) => (prev || []).map((m) => (m.senderId === viewerId && m.status !== "seen" && m.id <= String(p.messageId) ? { ...m, status: "seen" } : m)));
  });
  useSocketEvent("message:delivery", (p) => {
    if (!mine(p) || Number(p.userId) === viewerId) return;
    setMessages((prev) => (prev || []).map((m) => (m.id === String(p.messageId) && m.status === "sent" ? { ...m, status: "delivered" } : m)));
  });
  useSocketEvent("conversation:updated", (p) => {
    if (String(p?.conversation?.id || p?.conversation?._id) !== conversationId) return;
    const pinned = new Set((p.conversation.pinnedMessageIds || []).map(String));
    setMessages((prev) => (prev || []).map((m) => (m.isPinned !== pinned.has(m.id) ? { ...m, isPinned: pinned.has(m.id) } : m)));
  });
  useEffect(() => {
    const onVisible = () => messages && scheduleRead(messages);
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [messages, scheduleRead]);

  // ── Thao tác ─────────────────────────────────────────
  const guard = async (fn: () => Promise<unknown>, success?: string) => {
    try {
      await fn();
      if (success) toast.show(success, "success");
    } catch (e) {
      toast.show(errorMessage(e), "error");
    }
  };
  const actions: BubbleActions = {
    onReact: (m, type) =>
      void guard(async () => {
        const res: any = type ? await api.reactMessage(m.id, type) : await api.unreactMessage(m.id);
        if (res?.chatMessage) replaceMessage(mapMessage(res.chatMessage, viewerId));
      }),
    onReply: (m) => setReplyTo(m),
    onForward: (m) => setForwarding(m),
    onPin: (m) =>
      void guard(async () => {
        await api.pinMessage(m.id, !m.isPinned);
        replaceMessage({ ...m, isPinned: !m.isPinned });
      }, m.isPinned ? "Đã bỏ ghim" : "Đã ghim tin nhắn"),
    onRecall: (m) =>
      window.confirm("Thu hồi tin nhắn với mọi người?") &&
      void guard(async () => {
        const res: any = await api.recallMessage(m.id, "all");
        if (res?.chatMessage) replaceMessage(mapMessage(res.chatMessage, viewerId));
      }),
    onTranslate: (m) => {
      setTranslations((t) => ({ ...t, [m.id]: "" }));
      void (async () => {
        try {
          // Dịch sang tiếng Việt; nếu tin vốn là tiếng Việt thì dịch sang tiếng Anh.
          let res = await api.translate(m.content, "vi");
          if (String(res.detectedLanguage || "").toLowerCase() === "vi") res = await api.translate(m.content, "en");
          setTranslations((t) => ({ ...t, [m.id]: res.translatedText }));
        } catch (e) {
          setTranslations((t) => ({ ...t, [m.id]: errorMessage(e, "Không dịch được tin nhắn") }));
        }
      })();
    },
    onDeleteForMe: (m) =>
      void guard(async () => {
        await api.deleteMessage(m.id);
        setMessages((prev) => (prev || []).filter((x) => x.id !== m.id));
      }),
  };

  const pinned = useMemo(() => (messages || []).filter((m) => m.isPinned && !m.isRecalled), [messages]);
  const lastMineId = useMemo(() => [...(messages || [])].reverse().find((m) => m.senderId === viewerId)?.id, [messages, viewerId]);

  if (error) {
    return (
      <div className="flex h-full items-center justify-center">
        <EmptyState
          icon="alert"
          title="Không mở được cuộc trò chuyện"
          description={error}
          action={
            <Link href="/messages">
              <Button>Về danh sách</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const title = conv ? conversationTitle(conv, viewerId) : "";
  const peer = conv ? conversationPeer(conv, viewerId) : null;
  const online = peer ? onlineUserIds.has(peer.userId) || Boolean(peer.online) : false;
  const typingIds = typing[conversationId] || [];
  const typingNames = typingIds.map((id) => conv?.members.find((m) => m.userId === id)?.fullName || "Ai đó");
  const disabledReason = conv?.isBlockedByMe ? "Bạn đã chặn người này. Bỏ chặn trong phần thông tin để tiếp tục nhắn tin." : conv?.isBlockedMe ? "Bạn không thể nhắn tin cho người này." : null;

  return (
    <div className="flex h-full flex-col bg-background">
      <header className="flex h-16 shrink-0 items-center gap-2 border-b border-border bg-surface px-2 sm:px-4">
        <Link href="/messages" className="md:hidden" aria-label="Quay lại danh sách">
          <span className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-surface-secondary">
            <Icon name="back" size={22} />
          </span>
        </Link>
        {conv ? (
          <button type="button" onClick={() => setInfoOpen(true)} className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-1 text-left hover:bg-surface-secondary">
            <Avatar src={conv.isGroup ? conv.avatarUrl : peer?.avatarUrl} name={title} size={42} online={online} />
            <span className="min-w-0">
              <span className="block truncate font-bold">{title}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {typingNames.length ? <span className="text-primary">{typingNames.join(", ")} đang soạn tin…</span> : conv.isGroup ? `${conv.members.length} thành viên` : online ? "Đang hoạt động" : "Ngoại tuyến"}
              </span>
            </span>
          </button>
        ) : (
          <span className="flex-1" />
        )}
        {FEATURES.calls ? (
          <>
            <IconButton icon="call" label="Gọi thoại" disabled={!connected || Boolean(disabledReason)} onClick={() => window.dispatchEvent(new CustomEvent("zc:start-call", { detail: { conversationId, callType: "voice" } }))} />
            <IconButton icon="video" label="Gọi video" disabled={!connected || Boolean(disabledReason)} onClick={() => window.dispatchEvent(new CustomEvent("zc:start-call", { detail: { conversationId, callType: "video" } }))} />
          </>
        ) : null}
        {FEATURES.ai ? <IconButton icon="sparkles" label="Trợ lý AI: tóm tắt, gợi ý trả lời" onClick={() => setAiOpen(true)} disabled={!messages?.length} /> : null}
        <IconButton icon="info" label="Thông tin cuộc trò chuyện" onClick={() => setInfoOpen(true)} disabled={!conv} />
      </header>

      {pinned.length ? (
        <div className="flex items-center gap-2 border-b border-border bg-warning-soft/60 px-4 py-2 text-sm">
          <Icon name="pin" size={16} className="text-warning" />
          <span className="min-w-0 flex-1 truncate">
            <strong>{pinned[pinned.length - 1].senderName}:</strong> {messagePreview(pinned[pinned.length - 1])}
          </span>
          {pinned.length > 1 ? <span className="text-xs text-muted-foreground">+{pinned.length - 1} tin ghim</span> : null}
        </div>
      ) : null}

      <div ref={scrollRef} onScroll={onScroll} className="relative min-h-0 flex-1 overflow-y-auto px-2 py-3 sm:px-4" aria-live="polite" aria-relevant="additions">
        {messages === null ? (
          <div className="flex h-full items-center justify-center">
            <Spinner size={28} className="text-primary" />
          </div>
        ) : (
          <>
            {loadingOlder ? (
              <div className="flex justify-center py-2">
                <Spinner size={18} className="text-primary" />
              </div>
            ) : !hasMore && messages.length ? (
              <p className="py-3 text-center text-xs text-muted-foreground">Đầu cuộc trò chuyện</p>
            ) : null}
            {!messages.length ? <EmptyState icon="chat" title="Chưa có tin nhắn" description={`Gửi lời chào tới ${title || "mọi người"} 👋`} /> : null}
            <ol className="flex flex-col gap-0.5">
              {messages.map((m, i) => {
                const prev = messages[i - 1];
                const next = messages[i + 1];
                const day = formatDate(m.createdAt);
                const newDay = !prev || formatDate(prev.createdAt) !== day;
                const sameAsPrev = prev && !newDay && prev.senderId === m.senderId && new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() < GROUP_GAP_MS;
                const sameAsNext = next && next.senderId === m.senderId && formatDate(next.createdAt) === day && new Date(next.createdAt).getTime() - new Date(m.createdAt).getTime() < GROUP_GAP_MS;
                const isMine = m.senderId === viewerId;
                return (
                  <li key={m.id} className={sameAsPrev ? "" : "mt-2"}>
                    {newDay ? <p className="my-3 text-center text-xs font-semibold text-muted-foreground">{day}</p> : null}
                    <MessageBubble
                      m={m}
                      mine={isMine}
                      showAvatar={!sameAsNext}
                      showName={Boolean(conv?.isGroup) && !sameAsPrev}
                      showStatus={isMine && m.id === lastMineId}
                      actions={actions}
                      translation={translations[m.id]}
                    />
                  </li>
                );
              })}
            </ol>
            {typingNames.length ? <p className="mt-2 ml-10 text-xs text-muted-foreground italic">{typingNames.join(", ")} đang soạn tin…</p> : null}
          </>
        )}
      </div>
      {newBelow ? (
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              stickToBottom.current = true;
              scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
              setNewBelow(0);
            }}
            className="absolute -top-12 left-1/2 -translate-x-1/2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white shadow-lg"
          >
            {newBelow} tin nhắn mới ↓
          </button>
        </div>
      ) : null}

      <ChatComposer
        conversationId={conversationId}
        replyTo={replyTo}
        onCancelReply={() => setReplyTo(null)}
        viewerId={viewerId}
        inject={inject}
        disabledReason={disabledReason}
        onSent={(m) => {
          stickToBottom.current = true;
          appendMessage(m);
        }}
      />

      {conv ? <ConversationInfo open={infoOpen} onClose={() => setInfoOpen(false)} conversation={conv} onChanged={() => void loadConversation()} /> : null}
      <AiTools
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        messages={messages || []}
        viewerId={viewerId}
        viewerName={user?.fullName || "Tôi"}
        onPickReply={(text) => setInject({ text, nonce: Date.now() })}
      />
      <ForwardDialog message={forwarding} onClose={() => setForwarding(null)} currentId={conversationId} />
    </div>
  );
}

function ForwardDialog({ message, onClose, currentId }: { message: Message | null; onClose: () => void; currentId: string }) {
  const { user } = useAuth();
  const { conversations } = useChat();
  const toast = useToast();
  const [sent, setSent] = useState<Set<string>>(new Set());
  useEffect(() => setSent(new Set()), [message]);
  return (
    <Dialog open={Boolean(message)} onClose={onClose} title="Chuyển tiếp tin nhắn" size="sm">
      {message ? <p className="mb-3 rounded-2xl bg-surface-secondary px-3 py-2 text-sm">{messagePreview(message)}</p> : null}
      <ul className="flex flex-col">
        {(conversations || [])
          .filter((c) => c.id !== currentId)
          .map((c) => {
            const title = conversationTitle(c, user?.id);
            const peer = conversationPeer(c, user?.id);
            return (
              <li key={c.id} className="flex items-center gap-3 py-2">
                <Avatar src={c.isGroup ? c.avatarUrl : peer?.avatarUrl} name={title} size={40} />
                <span className="flex-1 truncate font-semibold">{title}</span>
                <Button
                  size="sm"
                  variant={sent.has(c.id) ? "secondary" : "soft"}
                  disabled={sent.has(c.id)}
                  onClick={async () => {
                    if (!message) return;
                    try {
                      await api.forwardMessage(message.id, c.id);
                      setSent((s) => new Set(s).add(c.id));
                    } catch (e) {
                      toast.show(errorMessage(e), "error");
                    }
                  }}
                >
                  {sent.has(c.id) ? "Đã gửi" : "Gửi"}
                </Button>
              </li>
            );
          })}
      </ul>
    </Dialog>
  );
}
