"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Avatar, Badge, IconButton, Skeleton, cn } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { RelativeTime } from "@/components/ui/RelativeTime";
import { useAuth } from "@/components/providers/AuthProvider";
import { useSocket } from "@/components/providers/SocketProvider";
import { ChatProvider, conversationPeer, conversationTitle, useChat } from "./ChatProvider";
import { ComposeDialog } from "./ComposeDialog";

export function MessagesShell({ children }: { children: React.ReactNode }) {
  return (
    <ChatProvider>
      <Shell>{children}</Shell>
    </ChatProvider>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const { activeId } = useChat();
  return (
    <div className={cn("flex overflow-hidden border-border md:h-dvh md:border-x", activeId ? "h-dvh" : "h-[calc(100dvh-3.75rem)]")}>
      <section aria-label="Danh sách hội thoại" className={cn("w-full shrink-0 border-r border-border md:w-80 lg:w-96", activeId && "hidden md:block")}>
        <ConversationList />
      </section>
      <section aria-label="Cuộc trò chuyện" className={cn("min-w-0 flex-1", !activeId && "hidden md:block")}>
        {children}
      </section>
    </div>
  );
}

function ConversationList() {
  const { user } = useAuth();
  const { onlineUserIds } = useSocket();
  const { conversations, activeId, typing } = useChat();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [compose, setCompose] = useState(false);
  const [filter, setFilter] = useState<"all" | "unread" | "groups">("all");

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (conversations || [])
      .filter((c) => (filter === "unread" ? Number(c.unreadCount) > 0 : filter === "groups" ? c.isGroup : true))
      .filter((c) => !term || conversationTitle(c, user?.id).toLowerCase().includes(term))
      .sort((a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)) || new Date(b.lastMessageAt || 0).getTime() - new Date(a.lastMessageAt || 0).getTime());
  }, [conversations, q, filter, user?.id]);

  return (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex items-center justify-between px-4 pt-4 pb-2">
        <h1 className="text-2xl font-extrabold">Tin nhắn</h1>
        <IconButton icon="edit" label="Cuộc trò chuyện mới" variant="soft" onClick={() => setCompose(true)} />
      </div>
      <div className="px-4 pb-2">
        <label className="flex h-10 items-center gap-2 rounded-2xl bg-surface-secondary px-3">
          <Icon name="search" size={17} className="text-muted-foreground" />
          <span className="sr-only">Tìm hội thoại</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm hội thoại" className="h-full flex-1 bg-transparent text-sm outline-none" />
        </label>
        <div className="mt-2 flex gap-1.5" role="tablist" aria-label="Lọc hội thoại">
          {(
            [
              ["all", "Tất cả"],
              ["unread", "Chưa đọc"],
              ["groups", "Nhóm"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={filter === value}
              onClick={() => setFilter(value)}
              className={cn("h-8 rounded-full px-3 text-xs font-semibold", filter === value ? "bg-primary text-white" : "bg-surface-secondary text-muted-foreground")}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {conversations === null ? (
          <div className="flex flex-col gap-3 p-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-12 w-12 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-1/2" />
                  <Skeleton className="h-3 w-3/4" />
                </div>
              </div>
            ))}
          </div>
        ) : list.length ? (
          <ul>
            {list.map((c) => {
              const peer = conversationPeer(c, user?.id);
              const title = conversationTitle(c, user?.id);
              const unread = Number(c.unreadCount || 0);
              const isTyping = (typing[c.id] || []).length > 0;
              const online = peer ? onlineUserIds.has(peer.userId) || Boolean(peer.online) : false;
              return (
                <li key={c.id}>
                  <Link
                    href={`/messages/${c.id}`}
                    aria-current={activeId === c.id ? "page" : undefined}
                    className={cn("flex items-center gap-3 px-4 py-2.5 transition hover:bg-surface-secondary", activeId === c.id && "bg-primary-soft")}
                  >
                    <Avatar src={c.isGroup ? c.avatarUrl : peer?.avatarUrl} name={title} size={50} online={online} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1">
                        <span className={cn("truncate text-[15px]", unread ? "font-extrabold" : "font-semibold")}>{title}</span>
                        {c.isPinned ? <Icon name="pin" size={13} className="shrink-0 text-muted-foreground" label="Đã ghim" /> : null}
                        {c.isMuted ? <Icon name="mute" size={13} className="shrink-0 text-muted-foreground" label="Đã tắt thông báo" /> : null}
                        {c.lastMessageAt ? <RelativeTime date={c.lastMessageAt} className="ml-auto shrink-0 text-[11px] text-muted-foreground" /> : null}
                      </span>
                      <span className="flex items-center gap-2">
                        <span className={cn("truncate text-sm", unread ? "font-semibold text-foreground" : "text-muted-foreground", isTyping && "text-primary italic")}>
                          {isTyping ? "Đang soạn tin…" : c.lastMessage || "Bắt đầu trò chuyện"}
                        </span>
                        <Badge count={unread} className="ml-auto" />
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="px-6 py-10 text-center text-sm text-muted-foreground">{q || filter !== "all" ? "Không có hội thoại phù hợp." : "Chưa có cuộc trò chuyện nào."}</p>
        )}
      </div>
      <ComposeDialog open={compose} onClose={() => setCompose(false)} onCreated={(c) => router.push(`/messages/${c.id}`)} />
    </div>
  );
}
