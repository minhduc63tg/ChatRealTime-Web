"use client";

import { useCallback, useEffect, useState } from "react";
import { Avatar, Button, Card, EmptyState, Input, Skeleton } from "@/components/ui/primitives";
import { errorMessage, useToast } from "@/components/providers/ToastProvider";
import { api, type StaffUser } from "@/lib/client-api";
import { isValidUsernameFormat } from "@/shared/slugify";
import { ACCOUNT_STATUS, MODERATOR_PERMISSIONS, StatusPill } from "./labels";

/** Danh sách kiểm duyệt viên: tạo tài khoản mới, phân quyền từng mục, thu hồi quyền. */
export function ModeratorsPanel() {
  const toast = useToast();
  const [list, setList] = useState<StaffUser[] | null>(null);
  const [saving, setSaving] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setList(await api.moderators());
    } catch (e) {
      toast.show(errorMessage(e), "error");
      setList([]);
    }
  }, [toast]);
  useEffect(() => {
    void load();
  }, [load]);

  const togglePermission = async (m: StaffUser, key: string) => {
    const current = m.permissions.length ? m.permissions : MODERATOR_PERMISSIONS.map((p) => p.key);
    const next = current.includes(key) ? current.filter((p) => p !== key) : [...current, key];
    if (!next.length) return toast.show("Kiểm duyệt viên cần ít nhất một quyền (hoặc thu hồi vai trò).", "error");
    // Cập nhật ngay trên giao diện, lỗi thì hoàn tác.
    const before = list;
    setList((prev) => (prev || []).map((x) => (x.id === m.id ? { ...x, permissions: next } : x)));
    setSaving(m.id);
    try {
      await api.updateModerator(m.id, { permissions: next });
      toast.show("Đã cập nhật quyền", "success");
    } catch (e) {
      setList(before);
      toast.show(errorMessage(e), "error");
    } finally {
      setSaving(null);
    }
  };

  const demote = async (m: StaffUser) => {
    if (!window.confirm(`Thu hồi quyền kiểm duyệt của ${m.fullName}? Tài khoản trở thành người dùng thường.`)) return;
    setSaving(m.id);
    try {
      await api.updateModerator(m.id, { role: "USER" });
      toast.show("Đã thu hồi quyền", "success");
      await load();
    } catch (e) {
      toast.show(errorMessage(e), "error");
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_22rem]">
      <Card as="section" aria-labelledby="mods-title">
        <h2 id="mods-title" className="px-4 pt-4 font-bold">
          Kiểm duyệt viên ({list?.length ?? "…"})
        </h2>
        {list === null ? (
          <div className="p-4">
            <Skeleton className="h-24 w-full" />
          </div>
        ) : list.length ? (
          <ul className="divide-y divide-border">
            {list.map((m) => {
              const perms = m.permissions.length ? m.permissions : MODERATOR_PERMISSIONS.map((p) => p.key);
              return (
                <li key={m.id} className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar src={m.avatarUrl} name={m.fullName} size={40} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{m.fullName}</span>
                      <span className="text-xs text-muted-foreground">@{m.username}</span>
                    </span>
                    <StatusPill map={ACCOUNT_STATUS} value={m.accountStatus} />
                    <Button size="sm" variant="ghost" className="text-danger" disabled={saving === m.id} onClick={() => void demote(m)}>
                      Thu hồi
                    </Button>
                  </div>
                  <fieldset className="mt-2 flex flex-wrap gap-x-4 gap-y-1 pl-13" disabled={saving === m.id}>
                    <legend className="sr-only">Quyền của {m.fullName}</legend>
                    {MODERATOR_PERMISSIONS.map((p) => (
                      <label key={p.key} className="flex cursor-pointer items-center gap-2 text-sm">
                        <input type="checkbox" checked={perms.includes(p.key)} onChange={() => void togglePermission(m, p.key)} className="h-4 w-4 accent-primary" />
                        {p.label}
                      </label>
                    ))}
                  </fieldset>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState icon="admin" title="Chưa có kiểm duyệt viên" description="Tạo tài khoản mới, hoặc cấp quyền cho người dùng có sẵn ở tab Người dùng." />
        )}
      </Card>
      <CreateModerator onCreated={() => void load()} />
    </div>
  );
}

function CreateModerator({ onCreated }: { onCreated: () => void }) {
  const toast = useToast();
  const [form, setForm] = useState({ username: "", displayName: "", password: "", email: "" });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const usernameOk = isValidUsernameFormat(form.username.trim().toLowerCase());

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usernameOk) return toast.show("Username 3–30 ký tự: chữ thường không dấu, số, . và _", "error");
    if (form.password.length < 8) return toast.show("Mật khẩu cần ít nhất 8 ký tự", "error");
    setBusy(true);
    try {
      await api.createModerator({
        username: form.username.trim().toLowerCase(),
        password: form.password,
        displayName: form.displayName.trim() || undefined,
        email: form.email.trim() || undefined,
      });
      toast.show("Đã tạo kiểm duyệt viên", "success");
      setForm({ username: "", displayName: "", password: "", email: "" });
      onCreated();
    } catch (err) {
      toast.show(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card as="section" className="h-fit p-4" aria-labelledby="new-mod">
      <h2 id="new-mod" className="mb-3 font-bold">
        Tạo tài khoản kiểm duyệt
      </h2>
      <form onSubmit={submit} className="flex flex-col gap-3" autoComplete="off">
        <Input label="Username (dùng để đăng nhập)" name="modUsername" value={form.username} onChange={set("username")} autoCapitalize="none" required />
        <Input label="Tên hiển thị" name="modDisplayName" value={form.displayName} onChange={set("displayName")} placeholder="Kiểm duyệt viên" />
        <Input label="Email (không bắt buộc)" name="modEmail" type="email" value={form.email} onChange={set("email")} />
        <Input label="Mật khẩu ban đầu" name="modPassword" type="password" autoComplete="new-password" hint="Ít nhất 8 ký tự; nhắc người nhận đổi sau khi đăng nhập" value={form.password} onChange={set("password")} required />
        <Button type="submit" loading={busy} disabled={!form.username || !form.password}>
          Tạo tài khoản
        </Button>
      </form>
    </Card>
  );
}
