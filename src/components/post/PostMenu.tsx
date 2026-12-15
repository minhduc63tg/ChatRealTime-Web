"use client";

import { useState } from "react";
import { IconButton, Button, Textarea } from "@/components/ui/primitives";
import { Dialog, Menu, SegmentedControl } from "@/components/ui/Dialog";
import { useAuth } from "@/components/providers/AuthProvider";
import { errorMessage, useToast } from "@/components/providers/ToastProvider";
import { useLoginPrompt } from "./LoginPrompt";
import { api } from "@/lib/client-api";
import { patchPost } from "@/lib/post-store";
import type { PublicPost } from "@/shared/types";

const REPORT_REASONS = ["Spam", "Nội dung phản cảm", "Quấy rối hoặc bắt nạt", "Thông tin sai sự thật", "Bạo lực", "Khác"];

/** Menu "…" của bài: sao chép liên kết, sửa/xóa (tác giả), báo cáo (người khác). */
export function PostMenu({ post, content, visibility }: { post: PublicPost; content: string; visibility: string }) {
  const { user } = useAuth();
  const prompt = useLoginPrompt();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isAuthor = Boolean(user && user.id === post.author.userId);

  return (
    <div className="relative">
      <IconButton icon="more" label="Tùy chọn bài viết" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} />
      <Menu
        open={open}
        onClose={() => setOpen(false)}
        items={[
          {
            label: "Sao chép liên kết",
            onSelect: () => {
              void navigator.clipboard.writeText(`${window.location.origin}/p/${post.path}`);
              toast.show("Đã sao chép liên kết", "success");
            },
          },
          { label: "Sửa bài viết", onSelect: () => setEditing(true), hidden: !isAuthor },
          { label: "Xóa bài viết", onSelect: () => setConfirmDelete(true), danger: true, hidden: !isAuthor },
          { label: "Báo cáo bài viết", onSelect: () => (user ? setReporting(true) : prompt("báo cáo bài viết")), hidden: isAuthor },
        ]}
      />
      {isAuthor ? <EditPostDialog post={post} open={editing} onClose={() => setEditing(false)} initialContent={content} initialVisibility={visibility} /> : null}
      <ReportDialog targetType="post" targetId={post.id} open={reporting} onClose={() => setReporting(false)} />
      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Xóa bài viết?"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
              Hủy
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                try {
                  await api.deletePost(post.id);
                  patchPost(post.id, { deleted: true });
                  toast.show("Đã xóa bài viết", "success");
                  setConfirmDelete(false);
                } catch (error) {
                  toast.show(errorMessage(error), "error");
                }
              }}
            >
              Xóa
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted-foreground">Bài viết sẽ bị gỡ khỏi trang của bạn và không thể khôi phục.</p>
      </Dialog>
    </div>
  );
}

function EditPostDialog({
  post,
  open,
  onClose,
  initialContent,
  initialVisibility,
}: {
  post: PublicPost;
  open: boolean;
  onClose: () => void;
  initialContent: string;
  initialVisibility: string;
}) {
  const toast = useToast();
  const [content, setContent] = useState(initialContent);
  const [visibility, setVisibility] = useState<"public" | "friends" | "private">(
    initialVisibility === "private" ? "private" : initialVisibility === "friends" ? "friends" : "public",
  );
  const [busy, setBusy] = useState(false);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Sửa bài viết"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button
            loading={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const updated = await api.updatePost(post.id, { content, visibility });
                patchPost(post.id, { content: updated.content, visibility: updated.visibility });
                toast.show("Đã cập nhật bài viết", "success");
                onClose();
              } catch (error) {
                toast.show(errorMessage(error), "error");
              } finally {
                setBusy(false);
              }
            }}
          >
            Lưu
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <Textarea value={content} onChange={(e) => setContent(e.target.value)} rows={6} aria-label="Nội dung bài viết" />
        <SegmentedControl
          label="Ai có thể xem"
          value={visibility}
          onChange={setVisibility}
          options={[
            { value: "public", label: "Công khai" },
            { value: "friends", label: "Bạn bè" },
            { value: "private", label: "Chỉ mình tôi" },
          ]}
        />
      </div>
    </Dialog>
  );
}

export function ReportDialog({
  targetType,
  targetId,
  open,
  onClose,
}: {
  targetType: "post" | "comment" | "user" | "message";
  targetId: string | number;
  open: boolean;
  onClose: () => void;
}) {
  const toast = useToast();
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Báo cáo"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button
            variant="danger"
            loading={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const res = await api.report({ targetType, targetId, reason, details: details || undefined });
                toast.show(res.message || "Đã gửi báo cáo", "success");
                onClose();
              } catch (error) {
                toast.show(errorMessage(error), "error");
              } finally {
                setBusy(false);
              }
            }}
          >
            Gửi báo cáo
          </Button>
        </>
      }
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm text-muted-foreground">Vì sao bạn báo cáo nội dung này?</legend>
        {REPORT_REASONS.map((item) => (
          <label key={item} className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 hover:bg-surface-secondary">
            <input type="radio" name="reason" value={item} checked={reason === item} onChange={() => setReason(item)} className="accent-primary" />
            <span className="text-sm font-medium">{item}</span>
          </label>
        ))}
      </fieldset>
      <div className="mt-3">
        <Textarea placeholder="Chi tiết (không bắt buộc)" value={details} onChange={(e) => setDetails(e.target.value)} rows={3} aria-label="Chi tiết" />
      </div>
    </Dialog>
  );
}
