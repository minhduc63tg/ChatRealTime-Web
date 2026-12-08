"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button, Card, Input } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { useAuth } from "@/components/providers/AuthProvider";
import { errorMessage, useToast } from "@/components/providers/ToastProvider";
import { ApiError, api } from "@/lib/client-api";

const API_ORIGIN = process.env.NEXT_PUBLIC_API_ORIGIN || "http://localhost:5000";
const SITE_ORIGIN = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");

/** Chỉ cho phép chuyển về đường dẫn nội bộ (chống open redirect). */
export function safeNext(value: string | null) {
  return value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/api") ? value : "/";
}

function PasswordInput(props: React.ComponentProps<typeof Input>) {
  const [show, setShow] = useState(false);
  return (
    <Input
      {...props}
      type={show ? "text" : "password"}
      leftIcon="lock"
      right={
        <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"} className="text-muted-foreground">
          <Icon name={show ? "eyeOff" : "eye"} size={18} />
        </button>
      }
    />
  );
}

function GoogleButton() {
  // Dùng hằng NEXT_PUBLIC_SITE_URL (giống nhau ở server và trình duyệt), không đọc window lúc render → không lệch hydration.
  const href = `${API_ORIGIN}/api/auth/google?redirectOnError=${encodeURIComponent(`${SITE_ORIGIN}/login`)}`;
  return (
    <a
      href={href}
      className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-border bg-surface text-[15px] font-semibold hover:bg-surface-secondary"
    >
      <Icon name="logo" size={18} /> Tiếp tục với Google
    </a>
  );
}

function Divider() {
  return (
    <div className="my-4 flex items-center gap-3 text-xs text-muted-foreground">
      <span className="h-px flex-1 bg-border" /> hoặc <span className="h-px flex-1 bg-border" />
    </div>
  );
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { setUser } = useAuth();
  const [emailOrPhone, setId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(params.get("socialError") ? "Đăng nhập Google không thành công. Vui lòng thử lại." : null);
  const [busy, setBusy] = useState(false);
  const [needsOtp, setNeedsOtp] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const user = await api.login(emailOrPhone.trim(), password);
      setUser(user);
      router.replace(safeNext(params.get("next")));
      router.refresh();
    } catch (err) {
      const message = errorMessage(err);
      if (err instanceof ApiError && /OTP|xác thực/i.test(message)) setNeedsOtp(true);
      setError(message);
    } finally {
      setBusy(false);
    }
  };

  if (needsOtp) return <OtpForm emailOrPhone={emailOrPhone.trim()} onBack={() => setNeedsOtp(false)} />;

  return (
    <Card className="p-6 shadow-xl shadow-primary/5 sm:p-8">
      <h1 className="text-2xl font-extrabold">Đăng nhập</h1>
      <p className="mt-1 text-sm text-muted-foreground">Chào mừng bạn quay lại ZChat 👋</p>
      <div className="mt-6">
        <GoogleButton />
      </div>
      <Divider />
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Input label="Email hoặc số điện thoại" name="emailOrPhone" autoComplete="username" leftIcon="mail" value={emailOrPhone} onChange={(e) => setId(e.target.value)} required />
        <PasswordInput label="Mật khẩu" name="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {error ? (
          <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm font-medium text-danger">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-sm font-semibold text-primary hover:underline">
            Quên mật khẩu?
          </Link>
        </div>
        <Button type="submit" loading={busy} disabled={!emailOrPhone || !password} fullWidth size="lg">
          Đăng nhập
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Chưa có tài khoản?{" "}
        <Link href={`/register${params.get("next") ? `?next=${encodeURIComponent(params.get("next")!)}` : ""}`} className="font-semibold text-primary hover:underline">
          Đăng ký
        </Link>
      </p>
    </Card>
  );
}

export function RegisterForm() {
  const params = useSearchParams();
  const router = useRouter();
  const { setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ fullName: "", emailOrPhone: "", password: "", confirm: "", dateOfBirth: "", gender: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [otpFor, setOtpFor] = useState<{ id: string; debugCode?: string } | null>(null);
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password.length < 8) return setError("Mật khẩu cần ít nhất 8 ký tự.");
    if (form.password !== form.confirm) return setError("Mật khẩu nhập lại không khớp.");
    setBusy(true);
    setError(null);
    try {
      const res = await api.register({
        fullName: form.fullName.trim(),
        emailOrPhone: form.emailOrPhone.trim(),
        password: form.password,
        dateOfBirth: form.dateOfBirth || undefined,
        gender: form.gender || undefined,
      });
      if (res.requiresVerification) {
        setOtpFor({ id: res.emailOrPhone || form.emailOrPhone.trim(), debugCode: res.verificationCode });
        toast.show(res.message || "Đã gửi mã xác thực", "success");
      } else {
        const me = await api.me();
        setUser(me);
        router.replace(safeNext(params.get("next")));
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (otpFor) return <OtpForm emailOrPhone={otpFor.id} debugCode={otpFor.debugCode} onBack={() => setOtpFor(null)} />;

  return (
    <Card className="p-6 shadow-xl shadow-primary/5 sm:p-8">
      <h1 className="text-2xl font-extrabold">Tạo tài khoản</h1>
      <p className="mt-1 text-sm text-muted-foreground">Miễn phí, chỉ mất chưa đầy một phút.</p>
      <div className="mt-6">
        <GoogleButton />
      </div>
      <Divider />
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Input label="Họ và tên" name="fullName" autoComplete="name" leftIcon="profile" value={form.fullName} onChange={set("fullName")} required maxLength={100} />
        <Input label="Email hoặc số điện thoại" name="emailOrPhone" autoComplete="email" leftIcon="mail" value={form.emailOrPhone} onChange={set("emailOrPhone")} required />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Ngày sinh" name="dateOfBirth" type="date" value={form.dateOfBirth} onChange={set("dateOfBirth")} />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="f-gender" className="text-sm font-semibold">
              Giới tính
            </label>
            <select id="f-gender" value={form.gender} onChange={set("gender")} className="h-12 rounded-2xl bg-input px-3 text-[15px] outline-none focus:ring-2 focus:ring-primary/20">
              <option value="">Không nói</option>
              <option value="male">Nam</option>
              <option value="female">Nữ</option>
              <option value="other">Khác</option>
            </select>
          </div>
        </div>
        <PasswordInput label="Mật khẩu" name="password" autoComplete="new-password" hint="Ít nhất 8 ký tự" value={form.password} onChange={set("password")} required />
        <PasswordInput label="Nhập lại mật khẩu" name="confirm" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} required />
        {error ? (
          <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm font-medium text-danger">
            {error}
          </p>
        ) : null}
        <Button type="submit" loading={busy} disabled={!form.fullName || !form.emailOrPhone || !form.password} fullWidth size="lg">
          Đăng ký
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Đã có tài khoản?{" "}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Đăng nhập
        </Link>
      </p>
    </Card>
  );
}

export function OtpForm({ emailOrPhone, debugCode, onBack }: { emailOrPhone: string; debugCode?: string; onBack: () => void }) {
  const router = useRouter();
  const params = useSearchParams();
  const { setUser } = useAuth();
  const toast = useToast();
  const [code, setCode] = useState(debugCode || "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const user = await api.verifyRegistration(emailOrPhone, code.trim());
      setUser(user);
      toast.show("Xác thực thành công", "success");
      router.replace(safeNext(params.get("next")));
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-6 sm:p-8">
      <button type="button" onClick={onBack} className="mb-4 flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground">
        <Icon name="back" size={16} /> Quay lại
      </button>
      <h1 className="text-2xl font-extrabold">Nhập mã xác thực</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Mã gồm 6 chữ số đã được gửi tới <strong className="text-foreground">{emailOrPhone}</strong>.
      </p>
      {debugCode ? <p className="mt-2 rounded-xl bg-warning-soft px-3 py-2 text-xs text-warning">Môi trường dev: mã là {debugCode}</p> : null}
      <form onSubmit={verify} className="mt-6 flex flex-col gap-4">
        <Input
          label="Mã OTP"
          name="otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          className="text-center text-xl tracking-[0.5em]"
          error={error}
        />
        <Button type="submit" loading={busy} disabled={code.length < 6} fullWidth size="lg">
          Xác thực
        </Button>
        <Button
          variant="ghost"
          onClick={async () => {
            try {
              const res = await api.resendVerification(emailOrPhone);
              if (res.verificationCode) setCode(res.verificationCode);
              toast.show(res.message || "Đã gửi lại mã", "success");
            } catch (err) {
              toast.show(errorMessage(err), "error");
            }
          }}
        >
          Gửi lại mã
        </Button>
      </form>
    </Card>
  );
}

export function ForgotPasswordForm() {
  const router = useRouter();
  const toast = useToast();
  const [step, setStep] = useState<"request" | "reset">("request");
  const [emailOrPhone, setId] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const request = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.forgotPassword(emailOrPhone.trim());
      if (res.resetCode) setCode(res.resetCode);
      toast.show(res.message || "Đã gửi mã đặt lại mật khẩu", "success");
      setStep("reset");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const reset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return setError("Mật khẩu cần ít nhất 8 ký tự.");
    setBusy(true);
    setError(null);
    try {
      const res = await api.resetPassword(emailOrPhone.trim(), code.trim(), password);
      toast.show(res.message || "Đã đặt lại mật khẩu", "success");
      router.replace("/login");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-6 sm:p-8">
      <h1 className="text-2xl font-extrabold">Quên mật khẩu</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {step === "request" ? "Nhập email hoặc số điện thoại để nhận mã đặt lại." : `Nhập mã đã gửi tới ${emailOrPhone} và mật khẩu mới.`}
      </p>
      {step === "request" ? (
        <form onSubmit={request} className="mt-6 flex flex-col gap-4">
          <Input label="Email hoặc số điện thoại" name="emailOrPhone" leftIcon="mail" value={emailOrPhone} onChange={(e) => setId(e.target.value)} error={error} required />
          <Button type="submit" loading={busy} disabled={!emailOrPhone} fullWidth size="lg">
            Gửi mã
          </Button>
        </form>
      ) : (
        <form onSubmit={reset} className="mt-6 flex flex-col gap-4">
          <Input label="Mã xác nhận" name="code" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} required />
          <PasswordInput label="Mật khẩu mới" name="newPassword" autoComplete="new-password" hint="Ít nhất 8 ký tự" value={password} onChange={(e) => setPassword(e.target.value)} required />
          {error ? (
            <p role="alert" className="text-sm font-medium text-danger">
              {error}
            </p>
          ) : null}
          <Button type="submit" loading={busy} fullWidth size="lg">
            Đặt lại mật khẩu
          </Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Quay lại đăng nhập
        </Link>
      </p>
    </Card>
  );
}
