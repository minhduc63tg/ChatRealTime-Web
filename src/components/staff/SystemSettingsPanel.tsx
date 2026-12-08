"use client";

import { useEffect, useState } from "react";
import { Card, Spinner, Switch } from "@/components/ui/primitives";
import { errorMessage, useToast } from "@/components/providers/ToastProvider";
import { api } from "@/lib/client-api";

/**
 * Cấu hình hệ thống (system_setting "admin_console"). Chỉ liệt kê cờ backend thực sự dùng:
 * otp/register/maintenance/rate/session (auth.service), logging (nhật ký), notify (báo cáo ưu tiên).
 */
const SETTINGS: Array<{ key: string; label: string; description: string; danger?: boolean }> = [
  { key: "register", label: "Cho phép đăng ký mới", description: "Tắt thì không ai tạo được tài khoản mới (kể cả qua Google)." },
  { key: "otp", label: "Xác thực OTP khi đăng ký", description: "Người dùng phải nhập mã gửi qua email/SMS trước khi đăng nhập. Cần cấu hình SMTP." },
  { key: "rate", label: "Giới hạn số lần thử đăng nhập/OTP", description: "Chặn tạm thời khi thử sai quá nhiều lần trong 1 phút." },
  { key: "session", label: "Phiên ngắn cho quản trị/kiểm duyệt", description: "Tài khoản staff: token 5 phút, phiên 30 phút." },
  { key: "logging", label: "Ghi nhật ký thao tác", description: "Lưu mọi thao tác quản trị/kiểm duyệt vào tab Nhật ký." },
  { key: "notify", label: "Báo động báo cáo ưu tiên", description: "Phát sự kiện ưu tiên tới staff đang trực tuyến khi có báo cáo mới." },
  { key: "maintenance", label: "Chế độ bảo trì", description: "Chỉ quản trị viên đăng nhập được; người dùng khác bị từ chối.", danger: true },
];

export function SystemSettingsPanel() {
  const toast = useToast();
  const [settings, setSettings] = useState<Record<string, boolean> | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    api
      .systemSettings()
      .then((r) => {
        setSettings(r.settings);
        setUpdatedAt(r.updatedAt);
      })
      .catch((e) => toast.show(errorMessage(e), "error"));
  }, [toast]);

  const toggle = async (key: string, next: boolean) => {
    if (key === "maintenance" && next && !window.confirm("Bật chế độ bảo trì? Mọi người dùng không phải quản trị viên sẽ không đăng nhập được.")) return;
    const prev = settings;
    setSettings((s) => ({ ...(s || {}), [key]: next }));
    setSaving(key);
    try {
      setSettings(await api.saveSystemSettings({ ...(prev || {}), [key]: next }));
      setUpdatedAt(new Date().toISOString());
    } catch (e) {
      setSettings(prev);
      toast.show(errorMessage(e), "error");
    } finally {
      setSaving(null);
    }
  };

  return (
    <Card as="section" className="max-w-3xl p-5" aria-labelledby="sys-title">
      <h2 id="sys-title" className="text-lg font-bold">
        Cấu hình hệ thống
      </h2>
      <p className="mb-2 text-sm text-muted-foreground">
        Áp dụng ngay cho toàn bộ người dùng web và mobile.{updatedAt ? ` Cập nhật lần cuối: ${new Date(updatedAt).toLocaleString("vi-VN")}.` : ""}
      </p>
      {settings === null ? (
        <Spinner className="text-primary" />
      ) : (
        <div className="divide-y divide-border">
          {SETTINGS.map((s) => (
            <div key={s.key} className={s.danger && settings[s.key] ? "rounded-xl bg-danger-soft px-2" : undefined}>
              <Switch label={s.label} description={s.description} checked={Boolean(settings[s.key])} disabled={saving !== null} onChange={(next) => void toggle(s.key, next)} />
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
