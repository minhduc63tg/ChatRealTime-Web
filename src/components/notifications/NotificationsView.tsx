"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button, Card, EmptyState, IconButton, Skeleton, cn } from "@/components/ui/primitives";
import { Icon, type IconName } from "@/components/ui/Icon";
import { RelativeTime } from "@/components/ui/RelativeTime";
import { SegmentedControl } from "@/components/ui/Dialog";
import { useSocket, useSocketEvent } from "@/components/providers/SocketProvider";
import { errorMessage, useToast } from "@/components/providers/ToastProvider";
import { api } from "@/lib/client-api";
import type { AppNotification } from "@/shared/types";

const ICON_BY_TYPE: Record<string, IconName> = {
  like: "heart",
  comment: "comment",
  reply: "reply",
  friend_request: "userAdd",
  friend_accept: "friends",
  message: "chat",
  call: "call",
  missed_call: "call",
  report: "flag",
  warning: "warning",
};

/** Đường dẫn khi bấm thông báo (bài viết → /p/<id>, tin nhắn → /messages/<id>, bạn bè → /friends). */
function targetOf(n: AppNotification): string | null {
  const meta = n.meta || {};
  if (meta.postId) return `/p/${meta.postId}`;
  if (meta.conversationId) return `/messages/${meta.conversationId}`;
  if (String(n.type || "").startsWith("friend")) return "/friends";
  return null;
}

export function NotificationsView() {
  const router = useRouter();
  const toast = useToast();
  const { refreshUnread } = useSocket();
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const load = useCallback(async () => {
    try {
      setItems(await api.notifications());
    } catch (error) {
      toast.show(errorMessage(error), "error");
      setItems([]);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);
  useSocketEvent("notification:new", () => void load());

  const markRead = async (n: AppNotification) => {
    if (n.isRead) return;
    setItems((prev) => prev?.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)) || null);
    await api.readNotification(n.id).catch(() => undefined);
    refreshUnread();
  };

  const open = async (n: AppNotification) => {
    await markRead(n);
    const target = targetOf(n);
    if (target) router.push(target);
  };

  const visible = (items || []).filter((n) => filter === "all" || !n.isRead);
  const unreadCount = (items || []).filter((n) => !n.isRead).length;

  return (
    <>
      <div className="mb-4 flex items-start justify-between gap-3 px-1">
        <div>
          <h1 className="text-2xl font-extrabold">Thông báo</h1>
          <p className="text-sm text-muted-foreground">{unreadCount ? `${unreadCount} thông báo chưa đọc` : "Bạn đã xem hết thông báo"}</p>
        </div>
        <Button
          size="sm"
          variant="soft"
          leftIcon="checkAll"
          disabled={!unreadCount}
          onClick={async () => {
            setItems((prev) => prev?.map((x) => ({ ...x, isRead: true })) || null);
            await api.readAllNotifications().catch((e) => toast.show(errorMessage(e), "error"));
            refreshUnread();
          }}
        >
          Đọc tất cả
        </Button>
      </div>
      <div className="mb-3">
        <SegmentedControl
          label="Lọc thông báo"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "Tất cả" },
            { value: "unread", label: "Chưa đọc" },
          ]}
        />
      </div>
      <Card as="section">
        {items === null ? (
          <div className="flex flex-col gap-4 p-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex gap-3">
                <Skeleton className="h-11 w-11 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-3/4" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : visible.length ? (
          <ul className="divide-y divide-border">
            {visible.map((n) => (
              <li key={n.id} className={cn("group flex items-start gap-3 px-4 py-3 transition hover:bg-surface-secondary", !n.isRead && "bg-primary-soft/40")}>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                  <Icon name={ICON_BY_TYPE[String(n.type)] || "bell"} size={20} />
                </span>
                <button type="button" onClick={() => void open(n)} className="min-w-0 flex-1 text-left">
                  <span className={cn("block text-[15px]", !n.isRead ? "font-bold" : "font-medium")}>{n.title}</span>
                  {n.body ? <span className="mt-0.5 line-clamp-2 block text-sm text-muted-foreground">{n.body}</span> : null}
                  <RelativeTime date={n.createdAt} className="mt-1 block text-xs font-semibold text-primary" />
                </button>
                {!n.isRead ? <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-primary" aria-label="Chưa đọc" /> : null}
                <IconButton
                  icon="trash"
                  label="Xóa thông báo"
                  size={18}
                  className="opacity-60 hover:opacity-100"
                  onClick={async () => {
                    setItems((prev) => prev?.filter((x) => x.id !== n.id) || null);
                    await api.deleteNotification(n.id).catch((e) => toast.show(errorMessage(e), "error"));
                    refreshUnread();
                  }}
                />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon="bell" title={filter === "unread" ? "Không có thông báo chưa đọc" : "Chưa có thông báo"} />
        )}
      </Card>
    </>
  );
}
