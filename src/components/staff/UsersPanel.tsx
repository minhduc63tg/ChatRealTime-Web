"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Avatar, Card, EmptyState, Input, Skeleton, Spinner } from "@/components/ui/primitives";
import { useSocketEvent } from "@/components/providers/SocketProvider";
import { errorMessage } from "@/components/providers/ToastProvider";
import { api, type StaffUser } from "@/lib/client-api";
import { ACCOUNT_STATUS, ROLE_LABEL, StatusPill } from "./labels";
import { UserActions } from "./UserActions";
import type { StaffScope } from "./StaffConsole";

/** Tìm người dùng theo tên / @username / email / SĐT / id; thao tác theo quyền (UserActions). */
export function UsersPanel({ scope }: { scope: StaffScope }) {
  const [q, setQ] = useState("");
  const [users, setUsers] = useState<StaffUser[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (term: string) => {
      setLoading(true);
      try {
        setUsers(await api.staffUsers(scope, term.trim(), 100));
        setError(null);
      } catch (e) {
        setError(errorMessage(e));
      } finally {
        setLoading(false);
      }
    },
    [scope],
  );

  useEffect(() => {
    const t = setTimeout(() => void load(q), q ? 350 : 0);
    return () => clearTimeout(t);
  }, [q, load]);
  useSocketEvent("user:moderation-updated", () => void load(q));

  return (
    <div className="flex flex-col gap-4">
      <Input
        name="staffUserSearch"
        aria-label="Tìm người dùng"
        leftIcon="search"
        placeholder="Tên, @username, email, số điện thoại hoặc ID"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        right={loading ? <Spinner size={16} /> : null}
      />
      <Card as="section">
        {error ? (
          <EmptyState icon="alert" title="Không tải được danh sách" description={error} />
        ) : users === null ? (
          <div className="flex flex-col gap-3 p-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : users.length ? (
          <ul className="divide-y divide-border">
            {users.map((u) => (
              <li key={u.id} className="flex flex-col gap-3 px-4 py-3 md:flex-row md:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar src={u.avatarUrl} name={u.fullName} size={44} />
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      {u.username ? (
                        <Link href={`/@${u.username}`} target="_blank" className="truncate font-bold hover:underline">
                          {u.fullName}
                        </Link>
                      ) : (
                        <span className="truncate font-bold">{u.fullName}</span>
                      )}
                      <StatusPill map={ACCOUNT_STATUS} value={u.accountStatus} />
                      {u.role !== "user" ? <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary">{ROLE_LABEL[u.role] || u.role}</span> : null}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      #{u.id} · @{u.username || "—"} · {u.email || u.phone || "không có email/SĐT"}
                      {u.warningCount ? ` · ${u.warningCount} lần cảnh cáo` : ""}
                    </p>
                    {u.restrictionReason ? <p className="mt-0.5 text-xs text-warning">Lý do: {u.restrictionReason}</p> : null}
                    {u.lockedUntil && u.accountStatus === "temp_locked" ? (
                      <p className="text-xs text-muted-foreground">Khóa đến {new Date(u.lockedUntil).toLocaleString("vi-VN")}</p>
                    ) : null}
                  </div>
                </div>
                <UserActions target={u} onDone={() => void load(q)} compact />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon="search" title="Không tìm thấy người dùng" />
        )}
      </Card>
      <p className="px-1 text-xs text-muted-foreground">
        {scope === "admin"
          ? "Quản trị viên không xử lý được tài khoản quản trị viên khác hoặc chính mình."
          : "Kiểm duyệt viên không xử lý được tài khoản quản trị/kiểm duyệt, hoặc tài khoản đang bị quản trị viên khóa."}
      </p>
    </div>
  );
}
