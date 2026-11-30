"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Avatar, Badge, Button, Card, EmptyState, Input, Skeleton, Spinner } from "@/components/ui/primitives";
import { SegmentedControl } from "@/components/ui/Dialog";
import { useAuth } from "@/components/providers/AuthProvider";
import { useSocket, useSocketEvent } from "@/components/providers/SocketProvider";
import { errorMessage, useToast } from "@/components/providers/ToastProvider";
import { api } from "@/lib/client-api";

type FriendRow = { id: number; name: string; username?: string | null; avatarUrl?: string | null; status: string; requestedByMe: boolean };
type Tab = "friends" | "requests" | "find" | "blocked";

export function FriendsView() {
  const { user } = useAuth();
  const { socket, connected, onlineUserIds } = useSocket();
  const toast = useToast();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("friends");
  const [rows, setRows] = useState<FriendRow[] | null>(null);
  const [requests, setRequests] = useState<any[] | null>(null);
  const [blocked, setBlocked] = useState<any[] | null>(null);
  const [online, setOnline] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState<number | null>(null);

  const load = useCallback(async () => {
    const [f, r] = await Promise.all([api.friends().catch(() => []), api.friendRequests().catch(() => [])]);
    setRows(f);
    setRequests(r);
  }, []);
  useEffect(() => {
    if (user) void load();
  }, [user, load]);
  useEffect(() => {
    if (tab === "blocked" && blocked === null) api.blockedUsers().then(setBlocked).catch(() => setBlocked([]));
  }, [tab, blocked]);

  const accepted = useMemo(() => (rows || []).filter((f) => f.status === "accepted"), [rows]);
  const sent = useMemo(() => (rows || []).filter((f) => f.status !== "accepted" && f.requestedByMe), [rows]);

  // Trạng thái online ban đầu: hỏi server từng bạn (presence:check có ack), sau đó cập nhật theo presence:updated.
  const friendKey = accepted.map((f) => f.id).join(",");
  useEffect(() => {
    if (!socket || !connected || !friendKey) return;
    friendKey.split(",").forEach((id) =>
      socket.emit("presence:check", { userId: Number(id) }, (res: any) => {
        if (res?.online) setOnline((prev) => new Set(prev).add(Number(id)));
      }),
    );
  }, [socket, connected, friendKey]);
  const isOnline = (id: number) => online.has(id) || onlineUserIds.has(id);
  useSocketEvent("presence:updated", (p) => {
    const id = Number(p?.userId || 0);
    if (!id) return;
    setOnline((prev) => {
      const next = new Set(prev);
      if (p.online) next.add(id);
      else next.delete(id);
      return next;
    });
  });
  useSocketEvent("notification:new", (p) => {
    if (String(p?.notification?.type || p?.type || "").startsWith("friend")) void load();
  });

  const run = async (id: number, fn: () => Promise<unknown>, success: string) => {
    setBusy(id);
    try {
      await fn();
      toast.show(success, "success");
      await load();
    } catch (error) {
      toast.show(errorMessage(error), "error");
    } finally {
      setBusy(null);
    }
  };

  const message = async (id: number) => {
    try {
      const c = await api.createDirect(id);
      router.push(`/messages/${c.id}`);
    } catch (error) {
      toast.show(errorMessage(error), "error");
    }
  };

  const sorted = [...accepted].sort((a, b) => Number(isOnline(b.id)) - Number(isOnline(a.id)) || a.name.localeCompare(b.name, "vi"));

  return (
    <>
      <h1 className="mb-4 px-1 text-2xl font-extrabold">Bạn bè</h1>
      <div className="mb-4">
        <SegmentedControl
          label="Mục bạn bè"
          value={tab}
          onChange={setTab}
          options={[
            { value: "friends", label: `Bạn bè${accepted.length ? ` (${accepted.length})` : ""}` },
            { value: "requests", label: `Lời mời${requests?.length ? ` (${requests.length})` : ""}` },
            { value: "find", label: "Tìm bạn" },
            { value: "blocked", label: "Đã chặn" },
          ]}
        />
      </div>

      {tab === "friends" ? (
        <Card as="section">
          {rows === null ? (
            <ListSkeleton />
          ) : sorted.length ? (
            <ul className="divide-y divide-border">
              {sorted.map((f) => (
                <li key={f.id} className="flex items-center gap-3 px-4 py-3">
                  <PersonLink username={f.username}>
                    <Avatar src={f.avatarUrl} name={f.name} size={48} online={isOnline(f.id)} />
                  </PersonLink>
                  <span className="min-w-0 flex-1">
                    <PersonLink username={f.username}>
                      <span className="block truncate font-bold hover:underline">{f.name}</span>
                    </PersonLink>
                    <span className="block text-xs text-muted-foreground">{isOnline(f.id) ? "Đang hoạt động" : f.username ? `@${f.username}` : ""}</span>
                  </span>
                  <Button size="sm" variant="soft" leftIcon="chat" onClick={() => void message(f.id)}>
                    Nhắn tin
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={busy === f.id}
                    onClick={() => window.confirm(`Hủy kết bạn với ${f.name}?`) && void run(f.id, () => api.removeFriend(f.id), "Đã hủy kết bạn")}
                    aria-label={`Hủy kết bạn với ${f.name}`}
                    className="text-muted-foreground"
                  >
                    Hủy
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon="friends" title="Chưa có bạn bè" description="Tìm và kết bạn để bắt đầu trò chuyện." action={<Button onClick={() => setTab("find")}>Tìm bạn</Button>} />
          )}
        </Card>
      ) : null}

      {tab === "requests" ? (
        <div className="flex flex-col gap-4">
          <Card as="section" aria-labelledby="incoming">
            <h2 id="incoming" className="flex items-center gap-2 px-4 pt-4 font-bold">
              Lời mời kết bạn <Badge count={requests?.length || 0} />
            </h2>
            {requests === null ? (
              <ListSkeleton />
            ) : requests.length ? (
              <ul className="divide-y divide-border">
                {requests.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 px-4 py-3">
                    <Avatar src={r.avatarUrl} name={r.fullName} size={48} />
                    <PersonLink username={r.username}>
                      <span className="block min-w-0 flex-1 truncate font-bold hover:underline">{r.fullName}</span>
                    </PersonLink>
                    <span className="flex-1" />
                    <Button size="sm" loading={busy === r.id} onClick={() => void run(r.id, () => api.acceptFriend(r.id), "Đã chấp nhận lời mời")}>
                      Chấp nhận
                    </Button>
                    <Button size="sm" variant="secondary" disabled={busy === r.id} onClick={() => void run(r.id, () => api.removeFriend(r.id), "Đã từ chối")}>
                      Từ chối
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-4 py-6 text-sm text-muted-foreground">Không có lời mời nào.</p>
            )}
          </Card>
          {sent.length ? (
            <Card as="section" aria-labelledby="outgoing">
              <h2 id="outgoing" className="px-4 pt-4 font-bold">
                Đã gửi lời mời
              </h2>
              <ul className="divide-y divide-border">
                {sent.map((f) => (
                  <li key={f.id} className="flex items-center gap-3 px-4 py-3">
                    <Avatar src={f.avatarUrl} name={f.name} size={44} />
                    <span className="flex-1 truncate font-semibold">{f.name}</span>
                    <Button size="sm" variant="secondary" loading={busy === f.id} onClick={() => void run(f.id, () => api.removeFriend(f.id), "Đã hủy lời mời")}>
                      Hủy lời mời
                    </Button>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>
      ) : null}

      {tab === "find" ? <FindFriends friendIds={new Set((rows || []).map((f) => f.id))} onChanged={() => void load()} /> : null}

      {tab === "blocked" ? (
        <Card as="section">
          {blocked === null ? (
            <ListSkeleton />
          ) : blocked.length ? (
            <ul className="divide-y divide-border">
              {blocked.map((b) => (
                <li key={b.id} className="flex items-center gap-3 px-4 py-3">
                  <Avatar src={b.avatarUrl} name={b.fullName} size={44} />
                  <span className="flex-1 truncate font-semibold">{b.fullName}</span>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={busy === b.id}
                    onClick={() =>
                      void run(b.id, async () => {
                        await api.unblockUser(b.id);
                        setBlocked((prev) => (prev || []).filter((x) => x.id !== b.id));
                      }, "Đã bỏ chặn")
                    }
                  >
                    Bỏ chặn
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon="block" title="Bạn chưa chặn ai" />
          )}
        </Card>
      ) : null}
    </>
  );
}

function PersonLink({ username, children }: { username?: string | null; children: React.ReactNode }) {
  return username ? <Link href={`/@${username}`}>{children}</Link> : <>{children}</>;
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-3 p-4">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="h-12 w-12 rounded-full" />
          <Skeleton className="h-4 w-1/3" />
        </div>
      ))}
    </div>
  );
}

function FindFriends({ friendIds, onChanged }: { friendIds: Set<number>; onChanged: () => void }) {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [sentIds, setSentIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return setResults(null);
    setLoading(true);
    const t = setTimeout(() => {
      api
        .searchUsers(term)
        .then(setResults)
        .catch(() => setResults([]))
        .finally(() => setLoading(false));
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <Card as="section" className="p-4">
      <Input
        name="findFriends"
        aria-label="Tìm người dùng"
        leftIcon="search"
        placeholder="Tên, @username, email hoặc số điện thoại"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        right={loading ? <Spinner size={16} /> : null}
      />
      {results === null ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Nhập ít nhất 2 ký tự để tìm.</p>
      ) : results.length ? (
        <ul className="mt-3 divide-y divide-border">
          {results.map((u) => {
            const id = Number(u.userId);
            const already = friendIds.has(id) || sentIds.has(id);
            return (
              <li key={id} className="flex items-center gap-3 py-3">
                <Avatar src={u.avatarUrl} name={u.displayName} size={44} />
                <span className="min-w-0 flex-1">
                  {u.username ? (
                    <Link href={`/@${u.username}`} className="block truncate font-bold hover:underline">
                      {u.displayName}
                    </Link>
                  ) : (
                    <span className="block truncate font-bold">{u.displayName}</span>
                  )}
                  {u.username ? <span className="text-xs text-muted-foreground">@{u.username}</span> : null}
                </span>
                <Button
                  size="sm"
                  variant={already ? "secondary" : "primary"}
                  leftIcon={already ? "check" : "userAdd"}
                  disabled={already}
                  onClick={async () => {
                    try {
                      const res: any = await api.sendFriendRequest(id);
                      toast.show(res?.message || "Đã gửi lời mời kết bạn", "success");
                      setSentIds((s) => new Set(s).add(id));
                      onChanged();
                    } catch (error) {
                      toast.show(errorMessage(error), "error");
                    }
                  }}
                >
                  {friendIds.has(id) ? "Đã kết nối" : sentIds.has(id) ? "Đã gửi" : "Kết bạn"}
                </Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="py-6 text-center text-sm text-muted-foreground">Không tìm thấy ai.</p>
      )}
    </Card>
  );
}
