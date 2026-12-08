"use client";

import { useCallback, useEffect, useState } from "react";
import { Avatar, Button, Card, EmptyState, Skeleton } from "@/components/ui/primitives";
import { Icon, type IconName } from "@/components/ui/Icon";
import { RelativeTime } from "@/components/ui/RelativeTime";
import { useSocketEvent } from "@/components/providers/SocketProvider";
import { errorMessage } from "@/components/providers/ToastProvider";
import { api, type StaffReport, type StaffUser } from "@/lib/client-api";
import { formatCount } from "@/shared/format";
import { ACCOUNT_STATUS, REPORT_STATUS, StatusPill, TARGET_LABEL } from "./labels";
import type { StaffScope } from "./StaffConsole";

type Overview = { stats: Record<string, number>; reports: StaffReport[]; users: StaffUser[] };

const ADMIN_CARDS: Array<{ key: string; label: string; icon: IconName }> = [
  { key: "totalUsers", label: "Người dùng", icon: "friends" },
  { key: "totalPosts", label: "Bài viết", icon: "document" },
  { key: "totalComments", label: "Bình luận", icon: "comment" },
  { key: "totalReactions", label: "Lượt cảm xúc", icon: "heart" },
  { key: "pendingReports", label: "Báo cáo chờ xử lý", icon: "flag" },
  { key: "resolvedReports", label: "Báo cáo đã xử lý", icon: "checkCircle" },
];
const MOD_CARDS: Array<{ key: string; label: string; icon: IconName }> = [
  { key: "pendingReports", label: "Chờ xử lý", icon: "flag" },
  { key: "inReviewReports", label: "Đang xem", icon: "eye" },
  { key: "resolvedReports", label: "Đã xử lý", icon: "checkCircle" },
];

export function OverviewPanel({ scope, onOpenTab }: { scope: StaffScope; onOpenTab: (tab: string) => void }) {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      if (scope === "admin") {
        const r = await api.adminDashboard();
        setData({ stats: r.stats, reports: r.recentReports || [], users: r.recentUsers || [] });
      } else {
        const r = await api.modDashboard();
        setData({ stats: r.stats, reports: r.reports || [], users: r.reportedUsers || [] });
      }
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [scope]);

  useEffect(() => {
    void load();
  }, [load]);
  useSocketEvent("report:queueUpdated", () => void load());

  if (error) return <EmptyState icon="alert" title="Không tải được tổng quan" description={error} action={<Button onClick={() => void load()}>Thử lại</Button>} />;
  const cards = scope === "admin" ? ADMIN_CARDS : MOD_CARDS;

  return (
    <div className="flex flex-col gap-5">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {cards.map((c) => (
          <li key={c.key}>
            <Card className="flex items-center gap-3 p-4">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                <Icon name={c.icon} size={22} />
              </span>
              <span>
                <span className="block text-2xl font-extrabold">{data ? formatCount(Number(data.stats[c.key] || 0)) : <Skeleton className="h-7 w-12" />}</span>
                <span className="text-sm text-muted-foreground">{c.label}</span>
              </span>
            </Card>
          </li>
        ))}
      </ul>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card as="section" className="p-4" aria-labelledby="ov-reports">
          <div className="mb-2 flex items-center justify-between">
            <h2 id="ov-reports" className="font-bold">
              Báo cáo gần đây
            </h2>
            <Button size="sm" variant="ghost" onClick={() => onOpenTab("reports")}>
              Xem tất cả
            </Button>
          </div>
          {data === null ? (
            <Skeleton className="h-32 w-full" />
          ) : data.reports.length ? (
            <ul className="divide-y divide-border">
              {data.reports.slice(0, 8).map((r) => (
                <li key={r.id} className="flex items-center gap-3 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      {TARGET_LABEL[r.targetType] || r.targetType} · {r.reason || "Không rõ lý do"}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {r.reporterName || `#${r.userId}`} · <RelativeTime date={r.createdAt} />
                    </span>
                  </span>
                  <StatusPill map={REPORT_STATUS} value={r.status} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">Chưa có báo cáo nào 🎉</p>
          )}
        </Card>

        <Card as="section" className="p-4" aria-labelledby="ov-users">
          <h2 id="ov-users" className="mb-2 font-bold">
            {scope === "admin" ? "Người dùng mới" : "Tài khoản đang bị xử lý"}
          </h2>
          {data === null ? (
            <Skeleton className="h-32 w-full" />
          ) : data.users.length ? (
            <ul className="divide-y divide-border">
              {data.users.slice(0, 8).map((u) => (
                <li key={u.id} className="flex items-center gap-3 py-2.5">
                  <Avatar src={u.avatarUrl} name={u.fullName} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{u.fullName}</span>
                    <span className="text-xs text-muted-foreground">@{u.username || u.id}</span>
                  </span>
                  <StatusPill map={ACCOUNT_STATUS} value={u.accountStatus} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">Không có tài khoản nào.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
