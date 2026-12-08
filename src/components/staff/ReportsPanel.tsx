"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Dialog, SegmentedControl } from "@/components/ui/Dialog";
import { Avatar, Button, Card, EmptyState, Skeleton, Spinner, Textarea } from "@/components/ui/primitives";
import { RelativeTime } from "@/components/ui/RelativeTime";
import { useAuth } from "@/components/providers/AuthProvider";
import { useSocketEvent } from "@/components/providers/SocketProvider";
import { errorMessage, useToast } from "@/components/providers/ToastProvider";
import { api, type StaffReport, type StaffUser } from "@/lib/client-api";
import { isVideoUrl, resolveAssetUrl } from "@/shared/mappers";
import { ACCOUNT_STATUS, POST_STATUS, REPORT_STATUS, StatusPill, TARGET_LABEL, hasStaffPermission } from "./labels";
import { UserActions } from "./UserActions";
import type { StaffScope } from "./StaffConsole";

const FILTERS = [
  { value: "PENDING", label: "Chờ xử lý" },
  { value: "IN_REVIEW", label: "Đang xem" },
  { value: "RESOLVED", label: "Đã xử lý" },
  { value: "REJECTED", label: "Bác bỏ" },
  { value: "all", label: "Tất cả" },
];

/** Hàng đợi báo cáo; tự làm mới khi backend phát report:queueUpdated vào room staff. */
export function ReportsPanel({ scope }: { scope: StaffScope }) {
  const [status, setStatus] = useState("PENDING");
  const [reports, setReports] = useState<StaffReport[] | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setReports(await api.reports(scope, status));
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [scope, status]);

  useEffect(() => {
    setReports(null);
    void load();
  }, [load]);
  useSocketEvent("report:queueUpdated", () => void load());

  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl label="Lọc theo trạng thái" value={status} onChange={setStatus} options={FILTERS} />
      <Card as="section">
        {error ? (
          <EmptyState icon="alert" title="Không tải được báo cáo" description={error} action={<Button onClick={() => void load()}>Thử lại</Button>} />
        ) : reports === null ? (
          <div className="flex flex-col gap-3 p-4">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : reports.length ? (
          <ul className="divide-y divide-border">
            {reports.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => setOpenId(r.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-secondary">
                  <span className="flex h-10 w-16 shrink-0 items-center justify-center rounded-xl bg-surface-secondary text-xs font-bold">{TARGET_LABEL[r.targetType] || r.targetType}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{r.reason || "Không rõ lý do"}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      #{r.id} · bởi {r.reporterName || `#${r.userId}`} · <RelativeTime date={r.createdAt} />
                      {r.assigneeName ? ` · giao cho ${r.assigneeName}` : ""}
                    </span>
                  </span>
                  <StatusPill map={REPORT_STATUS} value={r.status} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon="checkCircle" title="Không có báo cáo" description="Không có báo cáo nào với bộ lọc này." />
        )}
      </Card>
      <ReportDialog id={openId} scope={scope} onClose={() => setOpenId(null)} onChanged={() => void load()} />
    </div>
  );
}

function ReportDialog({ id, scope, onClose, onChanged }: { id: number | null; scope: StaffScope; onClose: () => void; onChanged: () => void }) {
  const { user } = useAuth();
  const toast = useToast();
  const [report, setReport] = useState<StaffReport | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [moderators, setModerators] = useState<StaffUser[] | null>(null);

  // onClose của cha là hàm mới mỗi lần render → giữ qua ref để không tải lại/đặt lại hộp thoại.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  /** Tải lại chi tiết nhưng giữ nội dung đang hiện (không nháy, không gỡ hộp thoại con đang mở). */
  const load = useCallback(async () => {
    if (id === null) return;
    try {
      const r = await api.reportDetail(id);
      setReport(r);
      setNote((prev) => prev || r.resolutionNote || "");
    } catch (e) {
      toast.show(errorMessage(e), "error");
      onCloseRef.current();
    }
  }, [id, toast]);

  // Chỉ đặt lại khi mở báo cáo khác.
  useEffect(() => {
    setReport(null);
    setNote("");
    void load();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (id !== null && scope === "admin" && moderators === null) api.moderators().then(setModerators).catch(() => setModerators([]));
  }, [id, scope, moderators]);

  const act = async (key: string, fn: () => Promise<unknown>, success: string) => {
    setBusy(key);
    try {
      await fn();
      toast.show(success, "success");
      await load();
      onChanged();
    } catch (e) {
      toast.show(errorMessage(e), "error");
    } finally {
      setBusy(null);
    }
  };

  const target = report?.target;
  const media = resolveAssetUrl(target?.mediaUrl);
  const closed = report?.status === "RESOLVED" || report?.status === "REJECTED";
  const canPosts = hasStaffPermission(user, "manage_posts");
  const canComments = hasStaffPermission(user, "manage_comments");

  return (
    <Dialog open={id !== null} onClose={onClose} title={report ? `Báo cáo #${report.id} · ${TARGET_LABEL[report.targetType] || report.targetType}` : "Báo cáo"} size="lg">
      {!report ? (
        <div className="flex justify-center py-10">
          <Spinner size={26} className="text-primary" />
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-1.5 text-sm">
            <dt className="text-muted-foreground">Trạng thái</dt>
            <dd>
              <StatusPill map={REPORT_STATUS} value={report.status} />
            </dd>
            <dt className="text-muted-foreground">Lý do</dt>
            <dd className="font-semibold">{report.reason || "—"}</dd>
            {report.details && report.details !== report.reason ? (
              <>
                <dt className="text-muted-foreground">Mô tả</dt>
                <dd className="whitespace-pre-wrap">{report.details}</dd>
              </>
            ) : null}
            <dt className="text-muted-foreground">Người báo cáo</dt>
            <dd>
              {report.reporterName || `#${report.userId}`} · <RelativeTime date={report.createdAt} />
            </dd>
            {report.reviewerName ? (
              <>
                <dt className="text-muted-foreground">Người xử lý</dt>
                <dd>{report.reviewerName}</dd>
              </>
            ) : null}
          </dl>

          <section aria-labelledby="target-title" className="rounded-2xl border border-border p-4">
            <h3 id="target-title" className="mb-2 flex items-center gap-2 text-sm font-bold">
              Nội dung bị báo cáo {target?.status ? <StatusPill map={POST_STATUS} value={target.status} /> : null}
            </h3>
            {!target?.exists ? (
              <p className="text-sm text-muted-foreground">Không còn tìm thấy nội dung này (có thể đã bị xóa).</p>
            ) : (
              <>
                {target.author ? (
                  <div className="mb-3 flex items-center gap-3">
                    <Avatar src={resolveAssetUrl(target.author.avatarUrl)} name={target.author.fullName} size={40} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">
                        {target.author.username ? (
                          <Link href={`/@${target.author.username}`} target="_blank" className="hover:underline">
                            {target.author.fullName}
                          </Link>
                        ) : (
                          target.author.fullName
                        )}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        @{target.author.username || target.author.id} · {target.author.warningCount} lần cảnh cáo
                      </span>
                    </span>
                    <StatusPill map={ACCOUNT_STATUS} value={target.author.accountStatus} />
                  </div>
                ) : null}
                {target.content ? <p className="rounded-xl bg-surface-secondary px-3 py-2 text-sm whitespace-pre-wrap">{target.content}</p> : null}
                {media ? (
                  isVideoUrl(media) ? (
                    <video src={media} controls className="mt-2 max-h-64 rounded-xl" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={media} alt="Ảnh trong nội dung bị báo cáo" className="mt-2 max-h-64 rounded-xl" />
                  )
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  {report.targetType === "post" && canPosts ? (
                    <>
                      <Link href={`/p/${target.id}`} target="_blank">
                        <Button size="sm" variant="ghost" rightIcon="forward">
                          Mở bài viết
                        </Button>
                      </Link>
                      {target.status !== "hidden" ? (
                        <Button size="sm" variant="secondary" loading={busy === "hide"} onClick={() => void act("hide", () => api.moderatePost(target.id, "hidden", note || report.reason || undefined), "Đã ẩn bài viết")}>
                          Ẩn bài viết
                        </Button>
                      ) : null}
                      {target.status !== "deleted" ? (
                        <Button size="sm" variant="danger" loading={busy === "delete"} onClick={() => void act("delete", () => api.moderatePost(target.id, "deleted", note || report.reason || undefined), "Đã gỡ bài viết")}>
                          Gỡ bài viết
                        </Button>
                      ) : null}
                      {target.status !== "published" ? (
                        <Button size="sm" variant="soft" loading={busy === "restore"} onClick={() => void act("restore", () => api.moderatePost(target.id, "published"), "Đã khôi phục bài viết")}>
                          Khôi phục
                        </Button>
                      ) : null}
                    </>
                  ) : null}
                  {report.targetType === "comment" && canComments && target.status === "visible" ? (
                    <Button size="sm" variant="danger" loading={busy === "comment"} onClick={() => void act("comment", () => api.deleteComment(target.id), "Đã gỡ bình luận")}>
                      Gỡ bình luận
                    </Button>
                  ) : null}
                </div>
              </>
            )}
            {target?.author ? (
              <div className="mt-4 border-t border-border pt-3">
                <p className="mb-2 text-xs font-semibold text-muted-foreground uppercase">Xử lý {report.targetType === "user" ? "tài khoản" : "người đăng"}</p>
                <UserActions target={{ id: target.author.id, fullName: target.author.fullName, role: target.author.role, accountStatus: target.author.accountStatus }} onDone={() => void load()} />
              </div>
            ) : null}
          </section>

          {scope === "admin" ? (
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-semibold">Giao cho kiểm duyệt viên</span>
              <select
                value={report.assignedTo || ""}
                disabled={busy !== null || moderators === null}
                onChange={(e) => void act("assign", () => api.assignReport(report.id, Number(e.target.value) || null), "Đã phân công")}
                className="h-11 rounded-2xl bg-input px-3 outline-none"
              >
                <option value="">— Chưa giao —</option>
                {(moderators || []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} (@{m.username})
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <section aria-labelledby="resolve-title" className="flex flex-col gap-3">
            <h3 id="resolve-title" className="text-sm font-bold">
              Kết luận
            </h3>
            <Textarea name="resolutionNote" aria-label="Ghi chú xử lý" placeholder="Ghi chú xử lý (lưu vào báo cáo và nhật ký)" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
            <div className="flex flex-wrap justify-end gap-2">
              {report.status === "PENDING" ? (
                <Button variant="secondary" loading={busy === "review"} onClick={() => void act("review", () => api.reviewReport(report.id, "IN_REVIEW", note), "Đã nhận xử lý")}>
                  Nhận xử lý
                </Button>
              ) : null}
              <Button variant="secondary" disabled={closed && report.status === "REJECTED"} loading={busy === "reject"} onClick={() => void act("reject", () => api.reviewReport(report.id, "REJECTED", note || "Không vi phạm"), "Đã bác bỏ báo cáo")}>
                Bác bỏ (không vi phạm)
              </Button>
              <Button disabled={closed && report.status === "RESOLVED"} loading={busy === "resolve"} onClick={() => void act("resolve", () => api.reviewReport(report.id, "RESOLVED", note), "Đã đóng báo cáo")}>
                Đánh dấu đã xử lý
              </Button>
            </div>
          </section>
        </div>
      )}
    </Dialog>
  );
}
