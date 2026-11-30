"use client";

import { useEffect, useState } from "react";
import { Dialog, SegmentedControl } from "@/components/ui/Dialog";
import { Avatar, Button, Input, Spinner, cn } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { errorMessage, useToast } from "@/components/providers/ToastProvider";
import { api } from "@/lib/client-api";
import { useChat } from "./ChatProvider";
import type { Conversation } from "@/shared/types";

type Person = { id: number; name: string; username?: string | null; avatarUrl?: string | null };

/** Danh sách bạn bè đã chấp nhận (dùng chung cho tạo nhóm, thêm thành viên, chuyển tiếp). */
export function useFriends(enabled: boolean) {
  const [friends, setFriends] = useState<Person[] | null>(null);
  useEffect(() => {
    if (!enabled || friends) return;
    api
      .friends()
      .then((list) => setFriends(list.filter((f) => f.status === "accepted").map((f) => ({ id: f.id, name: f.name, username: f.username, avatarUrl: f.avatarUrl }))))
      .catch(() => setFriends([]));
  }, [enabled, friends]);
  return friends;
}

/** Bắt đầu chat 1-1 (tìm bất kỳ ai) hoặc tạo nhóm (chọn từ bạn bè, backend chỉ cho thêm bạn bè). */
export function ComposeDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (c: Conversation) => void }) {
  const toast = useToast();
  const { upsert } = useChat();
  const [mode, setMode] = useState<"direct" | "group">("direct");
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Person[]>([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<Person[]>([]);
  const [groupName, setGroupName] = useState("");
  const [busy, setBusy] = useState(false);
  const friends = useFriends(open);

  useEffect(() => {
    if (!open) {
      setQ("");
      setSelected([]);
      setGroupName("");
    }
  }, [open]);

  useEffect(() => {
    const term = q.trim();
    if (mode !== "direct" || term.length < 2) return setResults([]);
    setSearching(true);
    const t = setTimeout(() => {
      api
        .searchUsers(term)
        .then((users) => setResults(users.map((u: any) => ({ id: Number(u.userId), name: u.displayName, username: u.username, avatarUrl: u.avatarUrl }))))
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 300);
    return () => clearTimeout(t);
  }, [q, mode]);

  const startDirect = async (person: Person) => {
    setBusy(true);
    try {
      const c = await api.createDirect(person.id);
      upsert(c);
      onCreated(c);
      onClose();
    } catch (error) {
      toast.show(errorMessage(error), "error");
    } finally {
      setBusy(false);
    }
  };

  const createGroup = async () => {
    setBusy(true);
    try {
      const c = await api.createGroup(groupName.trim(), selected.map((p) => p.id));
      upsert(c);
      onCreated(c);
      onClose();
    } catch (error) {
      toast.show(errorMessage(error), "error");
    } finally {
      setBusy(false);
    }
  };

  const term = q.trim().toLowerCase();
  const people = mode === "direct" ? (term.length >= 2 ? results : friends || []) : (friends || []).filter((f) => !term || f.name.toLowerCase().includes(term));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Cuộc trò chuyện mới"
      footer={
        mode === "group" ? (
          <Button onClick={() => void createGroup()} loading={busy} disabled={!groupName.trim() || selected.length < 1}>
            Tạo nhóm ({selected.length})
          </Button>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-3">
        <SegmentedControl
          label="Loại hội thoại"
          value={mode}
          onChange={setMode}
          options={[
            { value: "direct", label: "Nhắn riêng" },
            { value: "group", label: "Tạo nhóm" },
          ]}
        />
        {mode === "group" ? <Input label="Tên nhóm" name="groupName" value={groupName} onChange={(e) => setGroupName(e.target.value)} maxLength={80} /> : null}
        <Input
          name="peopleSearch"
          leftIcon="search"
          placeholder={mode === "direct" ? "Tìm theo tên, @username, email…" : "Lọc bạn bè"}
          aria-label="Tìm người"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          right={searching ? <Spinner size={16} /> : null}
        />
        {mode === "group" && selected.length ? (
          <div className="flex flex-wrap gap-1.5">
            {selected.map((p) => (
              <button key={p.id} type="button" onClick={() => setSelected((s) => s.filter((x) => x.id !== p.id))} className="flex items-center gap-1 rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary">
                {p.name} <Icon name="close" size={12} />
              </button>
            ))}
          </div>
        ) : null}
        <p className="text-xs font-semibold text-muted-foreground uppercase">{mode === "direct" && term.length >= 2 ? "Kết quả" : "Bạn bè"}</p>
        {friends === null && mode === "group" ? (
          <Spinner />
        ) : people.length ? (
          <ul className="-mx-2 flex max-h-80 flex-col overflow-y-auto">
            {people.map((p) => {
              const checked = selected.some((s) => s.id === p.id);
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => (mode === "direct" ? void startDirect(p) : setSelected((s) => (checked ? s.filter((x) => x.id !== p.id) : [...s, p])))}
                    aria-pressed={mode === "group" ? checked : undefined}
                    className={cn("flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-surface-secondary", checked && "bg-primary-soft")}
                  >
                    <Avatar src={p.avatarUrl} name={p.name} size={40} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{p.name}</span>
                      {p.username ? <span className="block truncate text-xs text-muted-foreground">@{p.username}</span> : null}
                    </span>
                    {mode === "group" ? <Icon name={checked ? "checkCircle" : "addCircle"} active={checked} size={22} className={checked ? "text-primary" : "text-muted-foreground"} /> : null}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="py-4 text-center text-sm text-muted-foreground">{mode === "direct" && term.length >= 2 ? "Không tìm thấy ai." : "Chưa có bạn bè."}</p>
        )}
      </div>
    </Dialog>
  );
}
