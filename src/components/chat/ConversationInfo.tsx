"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Dialog, SegmentedControl } from "@/components/ui/Dialog";
import { Avatar, Button, Input, Spinner, Switch, cn } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { RelativeTime } from "@/components/ui/RelativeTime";
import { useAuth } from "@/components/providers/AuthProvider";
import { useSocket } from "@/components/providers/SocketProvider";
import { errorMessage, useToast } from "@/components/providers/ToastProvider";
import { api, request } from "@/lib/client-api";
import { conversationPeer, conversationTitle, messagePreview, useChat } from "./ChatProvider";
import { useFriends } from "./ComposeDialog";
import type { Conversation, Message } from "@/shared/types";

const ROLE_LABEL: Record<string, string> = { leader: "Trưởng nhóm", deputy: "Phó nhóm", member: "Thành viên" };

export function ConversationInfo({ open, onClose, conversation, onChanged }: { open: boolean; onClose: () => void; conversation: Conversation; onChanged: () => void }) {
  const { user } = useAuth();
  const { onlineUserIds } = useSocket();
  const { remove, upsert } = useChat();
  const toast = useToast();
  const router = useRouter();
  const [tab, setTab] = useState<"info" | "media" | "search">("info");
  const [busy, setBusy] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(conversation.name || "");
  const peer = conversationPeer(conversation, user?.id);
  const myRole = conversation.role || conversation.members.find((m) => m.userId === user?.id)?.role || "member";
  const isLeader = myRole === "leader";
  const canManage = isLeader || myRole === "deputy";
  const title = conversationTitle(conversation, user?.id);

  const run = async (key: string, fn: () => Promise<unknown>, success?: string, after?: () => void) => {
    setBusy(key);
    try {
      await fn();
      if (success) toast.show(success, "success");
      after ? after() : onChanged();
    } catch (error) {
      toast.show(errorMessage(error), "error");
    } finally {
      setBusy(null);
    }
  };

  const openProfile = async (userId: number) => {
    try {
      const data = await request(`/public/users/by-id/${userId}`);
      if (data?.user?.username) router.push(`/@${data.user.username}`);
    } catch {
      toast.show("Không mở được trang cá nhân", "error");
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title="Thông tin cuộc trò chuyện" size="lg">
      <div className="flex flex-col items-center gap-2 pb-4 text-center">
        <Avatar src={conversation.isGroup ? conversation.avatarUrl : peer?.avatarUrl} name={title} size={80} />
        {renaming ? (
          <form
            className="flex w-full max-w-sm gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void run("rename", () => api.renameGroup(conversation.id, name.trim()), "Đã đổi tên nhóm", () => {
                setRenaming(false);
                onChanged();
              });
            }}
          >
            <div className="flex-1">
              <Input name="groupName" aria-label="Tên nhóm" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus />
            </div>
            <Button type="submit" loading={busy === "rename"} disabled={!name.trim()}>
              Lưu
            </Button>
          </form>
        ) : (
          <p className="flex items-center gap-1 text-lg font-bold">
            {title}
            {conversation.isGroup && canManage ? (
              <button type="button" onClick={() => setRenaming(true)} aria-label="Đổi tên nhóm" className="text-muted-foreground hover:text-primary">
                <Icon name="edit" size={16} />
              </button>
            ) : null}
          </p>
        )}
        <p className="text-sm text-muted-foreground">{conversation.isGroup ? `${conversation.members.length} thành viên` : peer && onlineUserIds.has(peer.userId) ? "Đang hoạt động" : "Trò chuyện riêng"}</p>
        {!conversation.isGroup && peer ? (
          <Button size="sm" variant="soft" leftIcon="profile" onClick={() => void openProfile(peer.userId)}>
            Xem trang cá nhân
          </Button>
        ) : null}
      </div>

      <SegmentedControl
        label="Mục thông tin"
        value={tab}
        onChange={setTab}
        options={[
          { value: "info", label: conversation.isGroup ? "Thành viên" : "Tùy chọn" },
          { value: "media", label: "Ảnh & tệp" },
          { value: "search", label: "Tìm tin" },
        ]}
      />

      <div className="mt-4">
        {tab === "info" ? (
          <>
            <Switch
              label="Tắt thông báo"
              description="Không nhận thông báo tin nhắn mới từ cuộc trò chuyện này."
              checked={Boolean(conversation.isMuted)}
              onChange={(next) => void run("mute", () => api.muteConversation(conversation.id, next), next ? "Đã tắt thông báo" : "Đã bật thông báo")}
            />
            <Switch
              label="Ghim cuộc trò chuyện"
              description="Luôn hiện ở đầu danh sách."
              checked={Boolean(conversation.isPinned)}
              onChange={(next) => void run("pin", () => api.pinConversation(conversation.id, next), next ? "Đã ghim" : "Đã bỏ ghim", () => upsert({ ...conversation, isPinned: next }))}
            />

            {conversation.isGroup ? (
              <section className="mt-4" aria-labelledby="members-title">
                <div className="mb-2 flex items-center justify-between">
                  <h3 id="members-title" className="font-bold">
                    Thành viên
                  </h3>
                  {canManage ? (
                    <Button size="sm" variant="soft" leftIcon="userAdd" onClick={() => setAdding(true)}>
                      Thêm
                    </Button>
                  ) : null}
                </div>
                <ul className="flex flex-col">
                  {conversation.members.map((m) => {
                    const me = m.userId === user?.id;
                    const role = m.role || "member";
                    return (
                      <li key={m.userId} className="flex items-center gap-3 rounded-xl px-1 py-2">
                        <Avatar src={m.avatarUrl} name={m.fullName} size={40} online={onlineUserIds.has(m.userId) || m.online} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">
                            {m.fullName}
                            {me ? " (bạn)" : ""}
                          </span>
                          <span className={cn("text-xs", role === "member" ? "text-muted-foreground" : "font-semibold text-primary")}>{ROLE_LABEL[role] || role}</span>
                        </span>
                        {!me && canManage && role !== "leader" ? (
                          <select
                            aria-label={`Thao tác với ${m.fullName}`}
                            value=""
                            disabled={busy !== null}
                            onChange={(e) => {
                              const action = e.target.value;
                              if (action === "remove" && window.confirm(`Xóa ${m.fullName} khỏi nhóm?`)) void run("member", () => api.removeMember(conversation.id, m.userId), "Đã xóa khỏi nhóm");
                              if (action === "deputy") void run("member", () => api.setDeputy(conversation.id, role === "deputy" ? null : m.userId), role === "deputy" ? "Đã bỏ phó nhóm" : "Đã đặt phó nhóm");
                              if (action === "leader" && window.confirm(`Chuyển quyền trưởng nhóm cho ${m.fullName}?`))
                                void run("member", () => api.transferLeader(conversation.id, m.userId), "Đã chuyển quyền trưởng nhóm");
                            }}
                            className="h-9 rounded-xl bg-surface-secondary px-2 text-sm"
                          >
                            <option value="">Tùy chọn…</option>
                            {isLeader ? <option value="deputy">{role === "deputy" ? "Bỏ phó nhóm" : "Đặt làm phó nhóm"}</option> : null}
                            {isLeader ? <option value="leader">Chuyển trưởng nhóm</option> : null}
                            <option value="remove">Xóa khỏi nhóm</option>
                          </select>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null}

            <div className="mt-5 flex flex-col gap-2 border-t border-border pt-4">
              <Button
                variant="secondary"
                leftIcon="trash"
                loading={busy === "clear"}
                onClick={() => window.confirm("Xóa toàn bộ lịch sử trò chuyện ở phía bạn?") && void run("clear", () => api.clearConversation(conversation.id), "Đã xóa lịch sử", onChanged)}
              >
                Xóa lịch sử trò chuyện
              </Button>
              {!conversation.isGroup && peer ? (
                <Button
                  variant="secondary"
                  leftIcon="block"
                  className="text-danger"
                  onClick={() =>
                    conversation.isBlockedByMe
                      ? void run("block", () => api.unblockUser(peer.userId), "Đã bỏ chặn")
                      : window.confirm(`Chặn ${peer.fullName}? Hai bạn sẽ không nhắn tin được cho nhau.`) && void run("block", () => api.blockUser(peer.userId), "Đã chặn")
                  }
                >
                  {conversation.isBlockedByMe ? "Bỏ chặn" : "Chặn người này"}
                </Button>
              ) : null}
              {conversation.isGroup ? (
                <Button
                  variant="secondary"
                  leftIcon="logout"
                  className="text-danger"
                  onClick={() =>
                    window.confirm(isLeader ? "Bạn là trưởng nhóm. Rời nhóm sẽ chuyển quyền cho người khác (nếu backend cho phép). Tiếp tục?" : "Rời khỏi nhóm này?") &&
                    void run("leave", () => api.leaveGroup(conversation.id), "Đã rời nhóm", () => {
                      remove(conversation.id);
                      onClose();
                      router.push("/messages");
                    })
                  }
                >
                  Rời nhóm
                </Button>
              ) : null}
              {conversation.isGroup && isLeader ? (
                <Button
                  variant="danger"
                  leftIcon="trash"
                  onClick={() =>
                    window.confirm("Giải tán nhóm? Mọi thành viên sẽ mất cuộc trò chuyện này.") &&
                    void run("dissolve", () => api.dissolveGroup(conversation.id), "Đã giải tán nhóm", () => {
                      remove(conversation.id);
                      onClose();
                      router.push("/messages");
                    })
                  }
                >
                  Giải tán nhóm
                </Button>
              ) : null}
            </div>
          </>
        ) : tab === "media" ? (
          <SharedMedia conversationId={conversation.id} />
        ) : (
          <MessageSearch conversationId={conversation.id} />
        )}
      </div>
      <AddMembersDialog open={adding} onClose={() => setAdding(false)} conversation={conversation} onAdded={onChanged} />
    </Dialog>
  );
}

function SharedMedia({ conversationId }: { conversationId: string }) {
  const { user } = useAuth();
  const [data, setData] = useState<{ photosVideos: Message[]; files: Message[] } | null>(null);
  useEffect(() => {
    api
      .sharedContent(conversationId, user?.id)
      .then(setData)
      .catch(() => setData({ photosVideos: [], files: [] }));
  }, [conversationId, user?.id]);
  if (!data) return <Spinner className="text-primary" />;
  if (!data.photosVideos.length && !data.files.length) return <p className="py-6 text-center text-sm text-muted-foreground">Chưa có ảnh hoặc tệp nào.</p>;
  return (
    <div className="flex flex-col gap-4">
      {data.photosVideos.length ? (
        <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
          {data.photosVideos.map((m) => (
            <li key={m.id}>
              <a href={m.mediaUrl} target="_blank" rel="noopener noreferrer" className="block aspect-square overflow-hidden rounded-xl bg-surface-secondary">
                {m.type === "video" ? (
                  <span className="flex h-full items-center justify-center text-muted-foreground">
                    <Icon name="video" size={28} />
                  </span>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.mediaUrl} alt={m.fileName || "Ảnh"} loading="lazy" className="h-full w-full object-cover" />
                )}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      {data.files.length ? (
        <ul className="flex flex-col gap-1">
          {data.files.map((m) => (
            <li key={m.id}>
              <a href={m.mediaUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-xl px-2 py-2 text-sm hover:bg-surface-secondary">
                <Icon name="document" size={18} className="text-primary" /> <span className="truncate">{m.fileName || "Tệp"}</span>
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function MessageSearch({ conversationId }: { conversationId: string }) {
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Message[] | null>(null);
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return setResults(null);
    const t = setTimeout(() => {
      api
        .messages(conversationId, { q: term, limit: 50 }, user?.id)
        .then(setResults)
        .catch(() => setResults([]));
    }, 350);
    return () => clearTimeout(t);
  }, [q, conversationId, user?.id]);
  return (
    <div className="flex flex-col gap-3">
      <Input name="msgSearch" aria-label="Tìm trong cuộc trò chuyện" leftIcon="search" placeholder="Nhập ít nhất 2 ký tự" value={q} onChange={(e) => setQ(e.target.value)} />
      {results === null ? null : results.length ? (
        <ul className="flex flex-col divide-y divide-border">
          {results.map((m) => (
            <li key={m.id} className="py-2">
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <strong className="text-foreground">{m.senderName}</strong> <RelativeTime date={m.createdAt} />
              </p>
              <p className="text-sm">{messagePreview(m)}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-center text-sm text-muted-foreground">Không tìm thấy tin nhắn.</p>
      )}
    </div>
  );
}

function AddMembersDialog({ open, onClose, conversation, onAdded }: { open: boolean; onClose: () => void; conversation: Conversation; onAdded: () => void }) {
  const toast = useToast();
  const friends = useFriends(open);
  const memberIds = new Set(conversation.members.map((m) => m.userId));
  const candidates = (friends || []).filter((f) => !memberIds.has(f.id));
  const [busy, setBusy] = useState<number | null>(null);
  return (
    <Dialog open={open} onClose={onClose} title="Thêm thành viên" size="sm">
      {friends === null ? (
        <Spinner className="text-primary" />
      ) : candidates.length ? (
        <ul className="flex flex-col">
          {candidates.map((f) => (
            <li key={f.id} className="flex items-center gap-3 py-2">
              <Avatar src={f.avatarUrl} name={f.name} size={40} />
              <span className="flex-1 truncate font-semibold">{f.name}</span>
              <Button
                size="sm"
                variant="soft"
                loading={busy === f.id}
                onClick={async () => {
                  setBusy(f.id);
                  try {
                    await api.addMember(conversation.id, f.id);
                    toast.show(`Đã thêm ${f.name}`, "success");
                    onAdded();
                  } catch (error) {
                    toast.show(errorMessage(error), "error");
                  } finally {
                    setBusy(null);
                  }
                }}
              >
                Thêm
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-4 text-center text-sm text-muted-foreground">Tất cả bạn bè đã ở trong nhóm.</p>
      )}
    </Dialog>
  );
}
