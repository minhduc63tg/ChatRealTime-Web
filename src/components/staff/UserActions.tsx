"use client";

import { useState } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { Button, Textarea } from "@/components/ui/primitives";
import { useAuth } from "@/components/providers/AuthProvider";
import { errorMessage, useToast } from "@/components/providers/ToastProvider";
import { api } from "@/lib/client-api";
import { hasStaffPermission } from "./labels";

type Target = { id: number; fullName: string; role: string; accountStatus: string };
type Action = "warn" | "restrict" | "temp-lock" | "restore" | "lock" | "delete" | "make-moderator" | "make-user";

const ACTION_COPY: Record<Action, { label: string; confirm: string; needsReason?: boolean; danger?: boolean }> = {
  warn: { label: "Cảnh cáo", confirm: "Cảnh cáo tài khoản này? Người dùng sẽ nhận thông báo kèm lý do.", needsReason: true },
  restrict: { label: "Hạn chế", confirm: "Hạn chế tài khoản? Người dùng vẫn đăng nhập được nhưng không gửi được tin nhắn.", needsReason: true },
  "temp-lock": { label: "Tạm khóa 7 ngày", confirm: "Tạm khóa 7 ngày? Người dùng bị đăng xuất khỏi mọi thiết bị.", needsReason: true, danger: true },
  restore: { label: "Khôi phục", confirm: "Khôi phục tài khoản về trạng thái hoạt động bình thường?" },
  lock: { label: "Khóa vĩnh viễn", confirm: "Khóa vĩnh viễn tài khoản? Chỉ quản trị viên mở lại được.", needsReason: true, danger: true },
  delete: { label: "Xóa tài khoản", confirm: "Xóa tài khoản? Người dùng không đăng nhập được nữa.", danger: true },
  "make-moderator": { label: "Cấp quyền kiểm duyệt", confirm: "Cấp quyền kiểm duyệt viên cho người này?" },
  "make-user": { label: "Thu hồi quyền kiểm duyệt", confirm: "Đưa người này về người dùng thường?" },
};

const LOCKED = ["locked", "deleted", "blocked", "hidden"];

/** Nút thao tác trên tài khoản theo quyền người đang xem (backend vẫn kiểm tra lại theo S10). */
export function UserActions({ target, onDone, compact }: { target: Target; onDone: () => void; compact?: boolean }) {
  const { user } = useAuth();
  const toast = useToast();
  const [pending, setPending] = useState<Action | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const isAdmin = String(user?.role) === "admin";
  const targetRole = String(target.role).toLowerCase();
  const status = String(target.accountStatus).toLowerCase();
  const self = user?.id === target.id;
  if (self || targetRole === "admin") return null;
  if (!isAdmin && targetRole === "moderator") return null;
  if (!isAdmin && LOCKED.includes(status)) return <span className="text-xs text-muted-foreground">Do quản trị viên xử lý</span>;

  const canModerate = hasStaffPermission(user, "manage_users");
  const actions: Action[] = [];
  if (canModerate && targetRole === "user") {
    if (status !== "temp_locked") actions.push("warn", "restrict");
    if (status !== "temp_locked" && !LOCKED.includes(status)) actions.push("temp-lock");
    if (status !== "active") actions.push("restore");
  }
  if (isAdmin) {
    if (!LOCKED.includes(status)) actions.push("lock");
    if (targetRole === "user" && status === "active") actions.push("make-moderator");
    if (targetRole === "moderator") actions.push("make-user");
    if (status !== "deleted") actions.push("delete");
  }
  if (!actions.length) return null;

  const run = async () => {
    if (!pending) return;
    const copy = ACTION_COPY[pending];
    if (copy.needsReason && !reason.trim()) return toast.show("Vui lòng ghi lý do", "error");
    setBusy(true);
    try {
      if (pending === "lock") await api.adminUpdateUser(target.id, { accountStatus: "LOCKED", restrictionReason: reason.trim(), reason: reason.trim() });
      else if (pending === "delete") await api.adminDeleteUser(target.id);
      else if (pending === "make-moderator") await api.updateModerator(target.id, { role: "MODERATOR" });
      else if (pending === "make-user") await api.updateModerator(target.id, { role: "USER" });
      else if (pending === "restore" && isAdmin && LOCKED.includes(status)) await api.adminUpdateUser(target.id, { accountStatus: "ACTIVE", restrictionReason: null, lockedUntil: null });
      else await api.modUserAction(target.id, pending as "warn" | "restrict" | "temp-lock" | "restore", reason.trim() || undefined);
      toast.show(`Đã ${copy.label.toLowerCase()}: ${target.fullName}`, "success");
      setPending(null);
      setReason("");
      onDone();
    } catch (e) {
      toast.show(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap gap-1.5">
        {actions.map((a) => (
          <Button key={a} size="sm" variant={ACTION_COPY[a].danger ? "danger" : a === "restore" ? "soft" : "secondary"} onClick={() => setPending(a)} className={compact ? "h-8 px-2.5 text-xs" : undefined}>
            {ACTION_COPY[a].label}
          </Button>
        ))}
      </div>
      <Dialog
        open={pending !== null}
        onClose={() => setPending(null)}
        title={pending ? `${ACTION_COPY[pending].label}: ${target.fullName}` : ""}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPending(null)}>
              Hủy
            </Button>
            <Button variant={pending && ACTION_COPY[pending].danger ? "danger" : "primary"} loading={busy} onClick={() => void run()}>
              Xác nhận
            </Button>
          </>
        }
      >
        {pending ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">{ACTION_COPY[pending].confirm}</p>
            {ACTION_COPY[pending].needsReason || pending === "restore" ? (
              <Textarea
                label={ACTION_COPY[pending].needsReason ? "Lý do (người dùng sẽ thấy)" : "Ghi chú (không bắt buộc)"}
                name="reason"
                rows={3}
                maxLength={300}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            ) : null}
          </div>
        ) : null}
      </Dialog>
    </>
  );
}
