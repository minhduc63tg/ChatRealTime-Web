"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import { useAuth } from "./AuthProvider";
import { api } from "@/lib/client-api";

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || process.env.NEXT_PUBLIC_API_ORIGIN || "http://localhost:5000";

async function fetchSocketToken(): Promise<string> {
  const res = await fetch("/api/auth/socket-token", { credentials: "same-origin", cache: "no-store" });
  if (!res.ok) return "";
  const data = await res.json().catch(() => ({}));
  return String(data?.token || "");
}

type Ctx = {
  socket: Socket | null;
  connected: boolean;
  unread: { messages: number; notifications: number };
  refreshUnread: () => void;
  onlineUserIds: Set<number>;
};

const SocketContext = createContext<Ctx>({
  socket: null,
  connected: false,
  unread: { messages: 0, notifications: 0 },
  refreshUnread: () => undefined,
  onlineUserIds: new Set(),
});

/** Cùng danh sách với mobile (src/hooks/useUnreadCounts.ts). */
const UNREAD_EVENTS = [
  "message:new",
  "conversation:updated",
  "conversation:seen",
  "conversation:members",
  "notification:new",
  "notification:updated",
  "notification:all-read",
  "notification:deleted",
];

/**
 * Socket.io dùng chung, chỉ nạp thư viện khi đã đăng nhập (giảm JS cho trang công khai).
 * Kết nối thẳng tới backend bằng access token ngắn hạn lấy từ BFF; mỗi lần (re)connect lấy token mới (B11).
 */
export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [unread, setUnread] = useState({ messages: 0, notifications: 0 });
  const [onlineUserIds, setOnline] = useState<Set<number>>(new Set());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadUnread = useCallback(async () => {
    const [conversations, notifications] = await Promise.all([api.conversations().catch(() => null), api.notifications().catch(() => null)]);
    setUnread((prev) => ({
      messages: conversations ? conversations.reduce((sum, c) => sum + Number(c.unreadCount || 0), 0) : prev.messages,
      notifications: notifications ? notifications.filter((n) => !n.isRead).length : prev.notifications,
    }));
  }, []);

  const refreshUnread = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void loadUnread(), 800);
  }, [loadUnread]);

  useEffect(() => {
    if (!user) {
      setSocket(null);
      setConnected(false);
      setUnread({ messages: 0, notifications: 0 });
      return;
    }
    let disposed = false;
    let instance: Socket | null = null;
    void (async () => {
      const { io } = await import("socket.io-client");
      if (disposed) return;
      instance = io(SOCKET_URL, {
        transports: ["websocket", "polling"],
        withCredentials: true,
        // Hàm auth chạy ở mỗi lần (re)connect → luôn dùng token còn hạn.
        auth: (cb) => {
          void fetchSocketToken().then((token) => cb({ token }));
        },
      });
      instance.on("connect", () => setConnected(true));
      instance.on("disconnect", () => setConnected(false));
      instance.on("connect_error", (error) => {
        // Middleware từ chối (token hết hạn) → socket.io không tự thử lại; tự kết nối lại sau 2s.
        if (error?.message === "unauthorized" && !instance?.active) setTimeout(() => instance?.connect(), 2000);
      });
      instance.on("auth:revoked", () => {
        window.location.href = "/login";
      });
      instance.on("presence:updated", (payload: any) => {
        const id = Number(payload?.userId || 0);
        if (!id) return;
        setOnline((prev) => {
          const next = new Set(prev);
          if (payload?.isOnline || payload?.online || payload?.status === "online") next.add(id);
          else next.delete(id);
          return next;
        });
      });
      UNREAD_EVENTS.forEach((event) => instance!.on(event, refreshUnread));
      setSocket(instance);
    })();
    refreshUnread();
    return () => {
      disposed = true;
      instance?.removeAllListeners();
      instance?.disconnect();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [user, refreshUnread]);

  return <SocketContext.Provider value={{ socket, connected, unread, refreshUnread, onlineUserIds }}>{children}</SocketContext.Provider>;
}

export const useSocket = () => useContext(SocketContext);

/** Đăng ký listener socket, tự gỡ khi unmount. */
export function useSocketEvent(event: string, handler: (payload: any) => void) {
  const { socket } = useSocket();
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  }, [handler]);
  useEffect(() => {
    if (!socket) return;
    const fn = (payload: any) => ref.current(payload);
    socket.on(event, fn);
    return () => {
      socket.off(event, fn);
    };
  }, [socket, event]);
}
