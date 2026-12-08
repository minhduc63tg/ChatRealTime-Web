"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { Button, EmptyState, Spinner, cn } from "@/components/ui/primitives";
import { Icon, type IconName } from "@/components/ui/Icon";
import { useAuth } from "@/components/providers/AuthProvider";
import { useSocketEvent } from "@/components/providers/SocketProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { hasStaffPermission } from "./labels";
import { OverviewPanel } from "./OverviewPanel";
import { ReportsPanel } from "./ReportsPanel";
import { UsersPanel } from "./UsersPanel";
import { PostsPanel } from "./PostsPanel";
import { ModeratorsPanel } from "./ModeratorsPanel";
import { AuditPanel } from "./AuditPanel";
import { SystemSettingsPanel } from "./SystemSettingsPanel";

export type StaffScope = "admin" | "moderator";
type Tab = { key: string; label: string; icon: IconName; permission?: string; adminOnly?: boolean };

const TABS: Tab[] = [
  { key: "overview", label: "Tổng quan", icon: "stats" },
  { key: "reports", label: "Báo cáo", icon: "flag", permission: "manage_reports" },
  { key: "users", label: "Người dùng", icon: "friends", permission: "manage_users" },
  { key: "posts", label: "Bài viết", icon: "document", adminOnly: true },
  { key: "moderators", label: "Kiểm duyệt viên", icon: "admin", adminOnly: true },
  { key: "audit", label: "Nhật ký", icon: "time", adminOnly: true },
  { key: "settings", label: "Cấu hình", icon: "settings", adminOnly: true },
];

/**
 * Bảng điều khiển dùng chung cho /admin và /moderator. Tab hiện theo vai trò và quyền;
 * backend vẫn kiểm tra quyền thật cho từng thao tác (S10). Tab lưu ở `?tab=` để chia sẻ/F5 được.
 */
export function StaffConsole({ scope }: { scope: StaffScope }) {
  const { user, loading } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const role = String(user?.role || "").toLowerCase();
  const allowed = scope === "admin" ? role === "admin" : role === "moderator" || role === "admin";
  const tabs = TABS.filter((t) => (t.adminOnly ? scope === "admin" : true)).filter((t) => !t.permission || hasStaffPermission(user, t.permission));
  const active = tabs.find((t) => t.key === params.get("tab"))?.key || "overview";

  // Báo cáo mới đến (staff room) → thông báo nhanh.
  useSocketEvent("report:created", () => toast.show("Có báo cáo mới cần xử lý", "info"));

  useEffect(() => {
    document.title = `${scope === "admin" ? "Quản trị" : "Kiểm duyệt"} · ZChat`;
  }, [scope]);

  if (loading) {
    return (
      <div className="flex h-dvh items-center justify-center">
        <Spinner size={28} className="text-primary" />
      </div>
    );
  }
  if (!user || !allowed) {
    return (
      <div className="flex h-dvh items-center justify-center">
        <EmptyState
          icon="lock"
          title="Bạn không có quyền truy cập trang này"
          description={scope === "admin" ? "Chỉ quản trị viên mới vào được bảng quản trị." : "Chỉ kiểm duyệt viên hoặc quản trị viên mới vào được trang này."}
          action={
            <Link href="/">
              <Button>Về trang chủ</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const setTab = (key: string) => router.replace(`${pathname}?tab=${key}`, { scroll: false });

  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-3 py-5 md:px-6">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold">
            <Icon name={scope === "admin" ? "admin" : "flag"} size={24} className="text-primary" />
            {scope === "admin" ? "Bảng quản trị" : "Kiểm duyệt nội dung"}
          </h1>
          <p className="text-sm text-muted-foreground">
            Đăng nhập với vai trò <strong>{role === "admin" ? "quản trị viên" : "kiểm duyệt viên"}</strong>. Mọi thao tác đều được ghi nhật ký.
          </p>
        </div>
        {role === "admin" && scope === "moderator" ? (
          <Link href="/admin" className="text-sm font-semibold text-primary hover:underline">
            Mở bảng quản trị →
          </Link>
        ) : null}
      </header>

      <nav aria-label="Mục quản trị" className="no-scrollbar mb-5 flex gap-1 overflow-x-auto rounded-2xl bg-surface-secondary p-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            aria-current={active === t.key ? "page" : undefined}
            className={cn(
              "flex h-10 shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition",
              active === t.key ? "bg-surface text-primary shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon name={t.icon} size={17} active={active === t.key} />
            {t.label}
          </button>
        ))}
      </nav>

      <section aria-label={tabs.find((t) => t.key === active)?.label} className="min-w-0 flex-1">
        {active === "overview" ? <OverviewPanel scope={scope} onOpenTab={setTab} /> : null}
        {active === "reports" ? <ReportsPanel scope={scope} /> : null}
        {active === "users" ? <UsersPanel scope={scope} /> : null}
        {active === "posts" ? <PostsPanel /> : null}
        {active === "moderators" ? <ModeratorsPanel /> : null}
        {active === "audit" ? <AuditPanel /> : null}
        {active === "settings" ? <SystemSettingsPanel /> : null}
      </section>
    </div>
  );
}
