"use client";

import { useEffect, useMemo, useState } from "react";
import { Card, EmptyState, Input, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/components/providers/ToastProvider";
import { api, type AuditLogEntry } from "@/lib/client-api";

/** 200 thao tác quản trị gần nhất (ghi khi cấu hình "Ghi nhật ký" đang bật). */
export function AuditPanel() {
  const [logs, setLogs] = useState<AuditLogEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    api
      .auditLogs(200)
      .then(setLogs)
      .catch((e) => setError(errorMessage(e)));
  }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (logs || []).filter((l) => !term || [l.action, l.targetType, l.targetId, l.description, l.actorRole, String(l.actorId)].some((v) => String(v || "").toLowerCase().includes(term)));
  }, [logs, q]);

  if (error) return <EmptyState icon="alert" title="Không tải được nhật ký" description={error} />;
  return (
    <div className="flex flex-col gap-4">
      <Input name="auditSearch" aria-label="Lọc nhật ký" leftIcon="search" placeholder="Lọc theo hành động, đối tượng, người thực hiện…" value={q} onChange={(e) => setQ(e.target.value)} />
      <Card as="section" className="overflow-x-auto">
        {logs === null ? (
          <div className="p-4">
            <Skeleton className="h-40 w-full" />
          </div>
        ) : filtered.length ? (
          <table className="w-full min-w-[720px] text-sm">
            <caption className="sr-only">Nhật ký quản trị</caption>
            <thead className="border-b border-border text-left text-xs text-muted-foreground uppercase">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-semibold">
                  Thời gian
                </th>
                <th scope="col" className="px-4 py-2.5 font-semibold">
                  Người thực hiện
                </th>
                <th scope="col" className="px-4 py-2.5 font-semibold">
                  Hành động
                </th>
                <th scope="col" className="px-4 py-2.5 font-semibold">
                  Đối tượng
                </th>
                <th scope="col" className="px-4 py-2.5 font-semibold">
                  Chi tiết
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((l) => (
                <tr key={l.auditLogId} className="align-top">
                  <td className="px-4 py-2.5 whitespace-nowrap text-muted-foreground">
                    <time dateTime={l.createdAt}>{new Date(l.createdAt).toLocaleString("vi-VN")}</time>
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    #{l.actorId ?? "—"} <span className="text-xs text-muted-foreground">{l.actorRole === "ADMIN" ? "Quản trị" : l.actorRole === "MODERATOR" ? "Kiểm duyệt" : l.actorRole}</span>
                  </td>
                  <td className="px-4 py-2.5 font-semibold">{l.action}</td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    {l.targetType} {l.targetId ? `#${l.targetId}` : ""}
                  </td>
                  <td className="max-w-xs px-4 py-2.5 break-words text-muted-foreground">{l.description || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <EmptyState icon="time" title="Chưa có nhật ký" description="Bật “Ghi nhật ký thao tác” ở tab Cấu hình để lưu lại các thao tác." />
        )}
      </Card>
    </div>
  );
}
