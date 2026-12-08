"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Avatar, Button, Card, Input, Spinner, Switch } from "@/components/ui/primitives";
import { Icon, type IconName } from "@/components/ui/Icon";
import { ThemeSwitcher } from "@/components/layout/Nav";
import { useAuth } from "@/components/providers/AuthProvider";
import { errorMessage, useToast } from "@/components/providers/ToastProvider";
import { api } from "@/lib/client-api";
import { isValidUsernameFormat } from "@/shared/slugify";
import { UPLOAD_LIMIT_MB, fileToBase64, megabytes } from "@/shared/upload-limits";

function Section({ id, icon, title, description, children }: { id: string; icon: IconName; title: string; description?: string; children: React.ReactNode }) {
  return (
    <Card as="section" className="p-5" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="flex items-center gap-2 text-lg font-bold">
        <Icon name={icon} size={20} className="text-primary" /> {title}
      </h2>
      {description ? <p className="mt-0.5 mb-3 text-sm text-muted-foreground">{description}</p> : <div className="mb-3" />}
      {children}
    </Card>
  );
}

export function SettingsView() {
  const { user, loading } = useAuth();
  if (loading || !user) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size={28} className="text-primary" />
      </div>
    );
  }
  return (
    <>
      <h1 className="mb-4 px-1 text-2xl font-extrabold">Cài đặt</h1>
      <div className="flex flex-col gap-4">
        <ProfileSection />
        <UsernameSection />
        <PrivacySection />
        <Section id="appearance" icon="moon" title="Giao diện" description="Sáng, tối hoặc theo cài đặt của thiết bị. Lưu trên trình duyệt này.">
          <ThemeSwitcher />
        </Section>
        <PasswordSection />
        <AccountSection />
      </div>
    </>
  );
}

/** Giới tính lưu ở cột `sex`: khớp cách backend ghi khi đăng ký (male=1, female=0, other=2). */
const GENDERS = [
  { value: "", label: "Không nói" },
  { value: "1", label: "Nam" },
  { value: "0", label: "Nữ" },
  { value: "2", label: "Khác" },
];

function ProfileSection() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [fullName, setFullName] = useState(user!.fullName);
  const [dob, setDob] = useState(user!.dateOfBirth || "");
  const [gender, setGender] = useState(user!.gender === null || user!.gender === undefined ? "" : String(user!.gender));
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return toast.show("Tên hiển thị không được để trống", "error");
    setBusy(true);
    try {
      const updated = await api.updateProfile({ fullName: fullName.trim(), dateOfBirth: dob || null, gender: gender === "" ? null : Number(gender) });
      setUser({ ...user!, ...updated });
      toast.show("Đã cập nhật hồ sơ", "success");
    } catch (error) {
      toast.show(errorMessage(error), "error");
    } finally {
      setBusy(false);
    }
  };

  const changeAvatar = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.show("Vui lòng chọn ảnh", "error");
    if (file.size > megabytes(UPLOAD_LIMIT_MB.avatar)) return toast.show(`Ảnh tối đa ${UPLOAD_LIMIT_MB.avatar}MB`, "error");
    setUploading(true);
    try {
      await api.uploadAvatar({ fileName: file.name, contentType: file.type, base64Data: await fileToBase64(file) });
      // Backend đã ghi avatarUrl vào hồ sơ → tải lại để có URL đã chuẩn hóa.
      setUser(await api.me());
      toast.show("Đã đổi ảnh đại diện", "success");
    } catch (error) {
      toast.show(errorMessage(error), "error");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <Section id="profile" icon="profile" title="Hồ sơ" description="Tên và ảnh đại diện hiển thị trên trang cá nhân, bài viết và tin nhắn.">
      <div className="mb-4 flex items-center gap-4">
        <Avatar src={user!.avatarUrl} name={user!.fullName} size={72} />
        <div className="flex flex-col gap-1">
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => void changeAvatar(e.target.files?.[0])} />
          <Button size="sm" variant="soft" leftIcon="camera" loading={uploading} onClick={() => fileRef.current?.click()}>
            Đổi ảnh đại diện
          </Button>
          <span className="text-xs text-muted-foreground">JPG, PNG, WEBP · tối đa {UPLOAD_LIMIT_MB.avatar}MB</span>
        </div>
      </div>
      <form onSubmit={save} className="flex flex-col gap-3">
        <Input label="Tên hiển thị" name="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={100} required />
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Ngày sinh" name="dateOfBirth" type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="f-gender-settings" className="text-sm font-semibold">
              Giới tính
            </label>
            <select id="f-gender-settings" value={gender} onChange={(e) => setGender(e.target.value)} className="h-12 rounded-2xl bg-input px-3 text-[15px] outline-none focus:ring-2 focus:ring-primary/20">
              {GENDERS.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">Ngày sinh, giới tính, email và số điện thoại không bao giờ hiện trên trang công khai.</p>
        <div className="flex justify-end">
          <Button type="submit" loading={busy}>
            Lưu hồ sơ
          </Button>
        </div>
      </form>
    </Section>
  );
}

function UsernameSection() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [value, setValue] = useState(user!.username || "");
  const [check, setCheck] = useState<{ state: "idle" | "checking" | "ok" | "bad"; message?: string }>({ state: "idle" });
  const [busy, setBusy] = useState(false);
  const normalized = value.trim().replace(/^@+/, "").toLowerCase();
  const unchanged = normalized === (user!.username || "");

  useEffect(() => {
    if (!normalized || unchanged) return setCheck({ state: "idle" });
    if (!isValidUsernameFormat(normalized)) {
      return setCheck({ state: "bad", message: "3–30 ký tự: chữ thường không dấu, số, dấu chấm (.) và gạch dưới (_); không bắt đầu/kết thúc bằng dấu chấm." });
    }
    setCheck({ state: "checking" });
    const t = setTimeout(() => {
      api
        .checkUsername(normalized)
        .then((r) => setCheck(r.valid && r.available ? { state: "ok", message: "Username có thể dùng" } : { state: "bad", message: r.message || "Username đã có người dùng" }))
        .catch(() => setCheck({ state: "idle" }));
    }, 400);
    return () => clearTimeout(t);
  }, [normalized, unchanged]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const updated = await api.changeUsername(normalized);
      setUser({ ...user!, ...updated });
      setValue(updated.username || normalized);
      toast.show("Đã đổi username", "success");
    } catch (error) {
      toast.show(errorMessage(error), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section id="username" icon="at" title="Username" description="Dùng làm địa chỉ trang cá nhân. Đổi username thì liên kết cũ sẽ không còn hoạt động.">
      <form onSubmit={save} className="flex flex-col gap-3">
        <Input
          label="Username"
          name="username"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          leftIcon="at"
          value={value}
          onChange={(e) => setValue(e.target.value.toLowerCase())}
          maxLength={31}
          error={check.state === "bad" ? check.message : null}
          hint={check.state === "ok" ? `✓ ${check.message}` : check.state === "checking" ? "Đang kiểm tra…" : undefined}
        />
        <p className="text-sm text-muted-foreground">
          Trang của bạn:{" "}
          <Link href={`/@${user!.username}`} className="font-semibold text-primary hover:underline">
            /@{user!.username}
          </Link>
        </p>
        <div className="flex justify-end">
          <Button type="submit" loading={busy} disabled={unchanged || check.state !== "ok"}>
            Đổi username
          </Button>
        </div>
      </form>
    </Section>
  );
}

type PrivacyKey = "allowSearchIndexing" | "privacyProfilePhoto" | "privacyLastSeen" | "allowFriendRequests" | "notificationMessages" | "notificationCalls";

const PRIVACY: Array<{ key: PrivacyKey; label: string; description: string; group: "privacy" | "notify" }> = [
  {
    key: "allowSearchIndexing",
    label: "Cho phép công cụ tìm kiếm hiển thị hồ sơ",
    description: "Google và công cụ khác có thể hiện trang cá nhân và bài viết công khai của bạn. Tắt thì trang vẫn xem được bằng liên kết nhưng không xuất hiện trên kết quả tìm kiếm.",
    group: "privacy",
  },
  { key: "privacyProfilePhoto", label: "Ảnh đại diện công khai", description: "Hiện ảnh đại diện trên trang công khai và kết quả tìm kiếm.", group: "privacy" },
  { key: "privacyLastSeen", label: "Hiện trạng thái hoạt động", description: "Người khác thấy bạn đang hoạt động hoặc hoạt động lần cuối khi nào.", group: "privacy" },
  { key: "allowFriendRequests", label: "Nhận lời mời kết bạn", description: "Cho phép người khác gửi lời mời kết bạn.", group: "privacy" },
  { key: "notificationMessages", label: "Thông báo tin nhắn", description: "Nhận thông báo khi có tin nhắn mới.", group: "notify" },
  { key: "notificationCalls", label: "Thông báo cuộc gọi", description: "Nhận thông báo cuộc gọi đến và cuộc gọi nhỡ.", group: "notify" },
];

function PrivacySection() {
  const toast = useToast();
  const [settings, setSettings] = useState<Record<string, boolean> | null>(null);
  const [saving, setSaving] = useState<PrivacyKey | null>(null);

  useEffect(() => {
    api
      .getSettings()
      .then(setSettings)
      .catch(() => setSettings({}));
  }, []);

  const toggle = async (key: PrivacyKey, next: boolean) => {
    setSettings((s) => ({ ...(s || {}), [key]: next }));
    setSaving(key);
    try {
      setSettings(await api.saveSettings({ [key]: next }));
    } catch (error) {
      setSettings((s) => ({ ...(s || {}), [key]: !next }));
      toast.show(errorMessage(error), "error");
    } finally {
      setSaving(null);
    }
  };

  const render = (group: "privacy" | "notify") =>
    PRIVACY.filter((p) => p.group === group).map((p) => (
      <Switch
        key={p.key}
        label={p.label}
        description={p.description}
        checked={p.key === "allowSearchIndexing" ? settings?.[p.key] !== false : Boolean(settings?.[p.key])}
        disabled={saving !== null}
        onChange={(next) => void toggle(p.key, next)}
      />
    ));

  return (
    <>
      <Section id="privacy" icon="lock" title="Quyền riêng tư">
        {settings === null ? <Spinner className="text-primary" /> : <div className="divide-y divide-border">{render("privacy")}</div>}
        <Link href="/friends" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
          Quản lý người đã chặn <Icon name="forward" size={14} />
        </Link>
      </Section>
      <Section id="notifications" icon="bell" title="Thông báo">
        {settings === null ? <Spinner className="text-primary" /> : <div className="divide-y divide-border">{render("notify")}</div>}
      </Section>
    </>
  );
}

function PasswordSection() {
  const toast = useToast();
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.next.length < 8) return setError("Mật khẩu mới cần ít nhất 8 ký tự.");
    if (form.next !== form.confirm) return setError("Mật khẩu nhập lại không khớp.");
    setBusy(true);
    setError(null);
    try {
      const res = await api.changePassword(form.current, form.next);
      toast.show(res.message || "Đã đổi mật khẩu", "success");
      setForm({ current: "", next: "", confirm: "" });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section id="password" icon="key" title="Đổi mật khẩu" description="Đổi mật khẩu sẽ đăng xuất khỏi các thiết bị khác; thiết bị này vẫn giữ đăng nhập.">
      <form onSubmit={submit} className="flex flex-col gap-3" autoComplete="on">
        <input type="text" name="username" autoComplete="username" hidden readOnly />
        <Input label="Mật khẩu hiện tại" name="currentPassword" type="password" autoComplete="current-password" value={form.current} onChange={set("current")} required />
        <Input label="Mật khẩu mới" name="newPassword" type="password" autoComplete="new-password" hint="Ít nhất 8 ký tự" value={form.next} onChange={set("next")} required />
        <Input label="Nhập lại mật khẩu mới" name="confirmPassword" type="password" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} required />
        {error ? (
          <p role="alert" className="text-sm font-medium text-danger">
            {error}
          </p>
        ) : null}
        <p className="text-xs text-muted-foreground">Tài khoản đăng nhập bằng Google chưa có mật khẩu: dùng “Quên mật khẩu” để tạo mật khẩu.</p>
        <div className="flex justify-end">
          <Button type="submit" loading={busy} disabled={!form.current || !form.next}>
            Đổi mật khẩu
          </Button>
        </div>
      </form>
    </Section>
  );
}

function AccountSection() {
  const { user, logout } = useAuth();
  return (
    <Section id="account" icon="settings" title="Tài khoản">
      <dl className="mb-4 grid gap-2 text-sm sm:grid-cols-[10rem_1fr]">
        {user!.email ? (
          <>
            <dt className="text-muted-foreground">Email</dt>
            <dd className="font-medium">{user!.email}</dd>
          </>
        ) : null}
        {user!.phone ? (
          <>
            <dt className="text-muted-foreground">Số điện thoại</dt>
            <dd className="font-medium">{user!.phone}</dd>
          </>
        ) : null}
        <dt className="text-muted-foreground">Vai trò</dt>
        <dd className="font-medium">{user!.role === "admin" ? "Quản trị viên" : user!.role === "moderator" ? "Kiểm duyệt viên" : "Người dùng"}</dd>
      </dl>
      <Button variant="secondary" leftIcon="logout" className="text-danger" onClick={() => void logout()}>
        Đăng xuất khỏi thiết bị này
      </Button>
    </Section>
  );
}
