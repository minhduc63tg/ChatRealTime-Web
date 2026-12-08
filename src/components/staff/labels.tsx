import { cn } from "@/components/ui/primitives";

/** Nhãn tiếng Việt cho trạng thái báo cáo / tài khoản / bài viết (dùng chung admin + kiểm duyệt). */
export const REPORT_STATUS: Record<string, { label: string; tone: string }> = {
  PENDING: { label: "Chờ xử lý", tone: "bg-warning-soft text-warning" },
  IN_REVIEW: { label: "Đang xem", tone: "bg-primary-soft text-primary" },
  REVIEWED: { label: "Đang xem", tone: "bg-primary-soft text-primary" },
  RESOLVED: { label: "Đã xử lý", tone: "bg-success-soft text-success" },
  REJECTED: { label: "Bác bỏ", tone: "bg-surface-secondary text-muted-foreground" },
};

export const ACCOUNT_STATUS: Record<string, { label: string; tone: string }> = {
  active: { label: "Hoạt động", tone: "bg-success-soft text-success" },
  warning: { label: "Bị cảnh cáo", tone: "bg-warning-soft text-warning" },
  restricted: { label: "Bị hạn chế", tone: "bg-warning-soft text-warning" },
  temp_locked: { label: "Tạm khóa", tone: "bg-danger-soft text-danger" },
  locked: { label: "Đã khóa", tone: "bg-danger-soft text-danger" },
  blocked: { label: "Bị chặn", tone: "bg-danger-soft text-danger" },
  hidden: { label: "Đã ẩn", tone: "bg-surface-secondary text-muted-foreground" },
  deleted: { label: "Đã xóa", tone: "bg-surface-secondary text-muted-foreground" },
};

export const POST_STATUS: Record<string, { label: string; tone: string }> = {
  published: { label: "Hiển thị", tone: "bg-success-soft text-success" },
  hidden: { label: "Đã ẩn", tone: "bg-warning-soft text-warning" },
  deleted: { label: "Đã gỡ", tone: "bg-danger-soft text-danger" },
  visible: { label: "Hiển thị", tone: "bg-success-soft text-success" },
  recalled: { label: "Đã thu hồi", tone: "bg-surface-secondary text-muted-foreground" },
};

export const ROLE_LABEL: Record<string, string> = { admin: "Quản trị viên", moderator: "Kiểm duyệt viên", user: "Người dùng" };

export const TARGET_LABEL: Record<string, string> = { post: "Bài viết", comment: "Bình luận", message: "Tin nhắn", user: "Người dùng" };

/** Quyền của kiểm duyệt viên (khớp DEFAULT_MODERATOR_PERMISSIONS ở backend report.service.ts). */
export const MODERATOR_PERMISSIONS: Array<{ key: string; label: string }> = [
  { key: "manage_reports", label: "Xử lý báo cáo" },
  { key: "manage_posts", label: "Ẩn/gỡ bài viết" },
  { key: "manage_comments", label: "Gỡ bình luận" },
  { key: "manage_users", label: "Cảnh cáo/hạn chế/tạm khóa người dùng" },
];

export function StatusPill({ map, value }: { map: Record<string, { label: string; tone: string }>; value: string }) {
  const item = map[value] || map[String(value).toLowerCase()] || map[String(value).toUpperCase()] || { label: value, tone: "bg-surface-secondary text-muted-foreground" };
  return <span className={cn("inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold whitespace-nowrap", item.tone)}>{item.label}</span>;
}

/** Moderator có quyền `permission`? Danh sách quyền rỗng = mặc định đủ quyền (giống backend assertPermission). */
export function hasStaffPermission(user: { role?: string; permissions?: string[] } | null, permission: string) {
  const role = String(user?.role || "").toLowerCase();
  if (role === "admin") return true;
  if (role !== "moderator") return false;
  const perms = user?.permissions || [];
  return perms.length === 0 || perms.includes(permission);
}
