"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Avatar, Button, Card, IconButton, cn } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { RelativeTime } from "@/components/ui/RelativeTime";
import { useAuth } from "@/components/providers/AuthProvider";
import { errorMessage, useToast } from "@/components/providers/ToastProvider";
import { useSocketEvent } from "@/components/providers/SocketProvider";
import { useLoginPrompt } from "./LoginPrompt";
import { RichText } from "./RichText";
import { ReportDialog } from "./PostMenu";
import { authorHref } from "./PostCard";
import { api } from "@/lib/client-api";
import { patchPost, usePostPatch } from "@/lib/post-store";
import { checkUploadSize, fileToBase64 } from "@/shared/upload-limits";
import type { PublicComment } from "@/shared/types";

type Initial = { comments: PublicComment[]; total: number; page: number | null; totalPages: number };

/**
 * Bình luận: danh sách ban đầu render sẵn phía server (có trong HTML cho SEO),
 * sau đó client tự tải lại khi người xem đăng nhập / gửi bình luận / có sự kiện realtime.
 */
export function CommentsSection({ postId, postAuthorId, initial }: { postId: string; postAuthorId: number; initial: Initial }) {
  const { user } = useAuth();
  const [data, setData] = useState<Initial>(initial);
  const [replyTo, setReplyTo] = useState<PublicComment | null>(null);
  const patch = usePostPatch(postId);

  const reload = async (page = data.page || 1) => {
    try {
      const next = await api.publicComments(postId, page);
      setData(next);
      // Trang đầu chứa đủ bình luận khi chỉ có 1 trang → cập nhật số đếm trên thẻ bài.
      if (next.totalPages <= 1) patchPost(postId, { commentCount: countAll(next.comments) });
    } catch {
      /* giữ dữ liệu cũ */
    }
  };

  useEffect(() => {
    if (user) void reload(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useSocketEvent("comment:created", (payload) => {
    if (String(payload?.postId || payload?.comment?.postId) === postId) void reload();
  });
  useSocketEvent("comment:deleted", (payload) => {
    if (String(payload?.postId) === postId) void reload();
  });

  if (patch.deleted) return null;

  return (
    <Card as="section" className="mt-4 p-4" aria-labelledby="binh-luan">
      <h2 id="binh-luan" className="mb-3 scroll-mt-20 text-lg font-bold">
        Bình luận {data.total ? <span className="text-muted-foreground">({data.total})</span> : null}
      </h2>
      <CommentComposer postId={postId} replyTo={replyTo} onCancelReply={() => setReplyTo(null)} onPosted={() => void reload()} />
      {data.comments.length ? (
        <ul className="mt-4 flex flex-col gap-4">
          {data.comments.map((comment) => (
            <CommentItem key={comment.id} comment={comment} postAuthorId={postAuthorId} onReply={setReplyTo} onChanged={() => void reload()} />
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">Chưa có bình luận nào. Hãy là người đầu tiên!</p>
      )}
      {data.totalPages > 1 ? (
        <div className="mt-4 flex justify-center gap-2">
          <Button size="sm" variant="secondary" disabled={(data.page || 1) <= 1} onClick={() => void reload((data.page || 1) - 1)}>
            Trước
          </Button>
          <span className="self-center text-sm text-muted-foreground">
            Trang {data.page}/{data.totalPages}
          </span>
          <Button size="sm" variant="secondary" disabled={(data.page || 1) >= data.totalPages} onClick={() => void reload((data.page || 1) + 1)}>
            Sau
          </Button>
        </div>
      ) : null}
    </Card>
  );
}

const countAll = (list: PublicComment[]): number => list.reduce((sum, c) => sum + 1 + countAll(c.replies || []), 0);

function CommentItem({
  comment,
  postAuthorId,
  onReply,
  onChanged,
  depth = 0,
}: {
  comment: PublicComment;
  postAuthorId: number;
  onReply: (c: PublicComment) => void;
  onChanged: () => void;
  depth?: number;
}) {
  const { user, isStaff } = useAuth();
  const prompt = useLoginPrompt();
  const toast = useToast();
  const [reaction, setReaction] = useState(comment.viewerReaction);
  const [count, setCount] = useState(comment.reactionCount);
  const [reporting, setReporting] = useState(false);
  const canDelete = Boolean(user && (user.id === comment.author.userId || user.id === postAuthorId || isStaff));

  useEffect(() => {
    setReaction(comment.viewerReaction);
    setCount(comment.reactionCount);
  }, [comment.viewerReaction, comment.reactionCount]);

  const toggleLike = async () => {
    if (!user) return prompt("thích bình luận");
    const liked = Boolean(reaction);
    setReaction(liked ? null : "like");
    setCount((c) => Math.max(0, c + (liked ? -1 : 1)));
    try {
      if (liked) await api.unreactComment(comment.id);
      else await api.reactComment(comment.id, "like");
    } catch (error) {
      setReaction(liked ? "like" : null);
      setCount(comment.reactionCount);
      toast.show(errorMessage(error), "error");
    }
  };

  return (
    <li>
      <article className="flex gap-3" aria-label={`Bình luận của ${comment.author.displayName}`}>
        <Link href={authorHref(comment.author)} tabIndex={-1} aria-hidden="true">
          <Avatar src={comment.author.avatarUrl} name={comment.author.displayName} size={depth ? 30 : 36} />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="inline-block max-w-full rounded-2xl bg-surface-secondary px-3.5 py-2">
            <Link href={authorHref(comment.author)} className="text-sm font-bold hover:underline">
              {comment.author.displayName}
            </Link>
            {comment.content ? <RichText text={comment.content} className="text-sm leading-relaxed break-words whitespace-pre-wrap" /> : null}
          </div>
          {comment.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={comment.imageUrl} alt="Ảnh trong bình luận" loading="lazy" className="mt-2 max-h-60 rounded-2xl" />
          ) : null}
          <div className="mt-1 flex items-center gap-3 px-2 text-xs font-semibold text-muted-foreground">
            <RelativeTime date={comment.createdAt} />
            <button type="button" onClick={() => void toggleLike()} className={cn("hover:underline", reaction && "text-primary")} aria-pressed={Boolean(reaction)}>
              Thích{count ? ` · ${count}` : ""}
            </button>
            {depth < 2 ? (
              <button type="button" onClick={() => (user ? onReply(comment) : prompt("trả lời bình luận"))} className="hover:underline">
                Trả lời
              </button>
            ) : null}
            {canDelete ? (
              <button
                type="button"
                className="hover:underline"
                onClick={async () => {
                  if (!window.confirm("Xóa bình luận này?")) return;
                  try {
                    await api.deleteComment(comment.id);
                    onChanged();
                  } catch (error) {
                    toast.show(errorMessage(error), "error");
                  }
                }}
              >
                Xóa
              </button>
            ) : user && user.id !== comment.author.userId ? (
              <button type="button" className="hover:underline" onClick={() => setReporting(true)}>
                Báo cáo
              </button>
            ) : null}
          </div>
          {comment.replies?.length ? (
            <ul className="mt-3 flex flex-col gap-3">
              {comment.replies.map((reply) => (
                <CommentItem key={reply.id} comment={reply} postAuthorId={postAuthorId} onReply={onReply} onChanged={onChanged} depth={depth + 1} />
              ))}
            </ul>
          ) : null}
        </div>
      </article>
      <ReportDialog targetType="comment" targetId={comment.id} open={reporting} onClose={() => setReporting(false)} />
    </li>
  );
}

function CommentComposer({
  postId,
  replyTo,
  onCancelReply,
  onPosted,
}: {
  postId: string;
  replyTo: PublicComment | null;
  onCancelReply: () => void;
  onPosted: () => void;
}) {
  const { user } = useAuth();
  const prompt = useLoginPrompt();
  const toast = useToast();
  const [text, setText] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (replyTo) inputRef.current?.focus();
  }, [replyTo]);

  if (!user) {
    return (
      <button
        type="button"
        onClick={() => prompt("bình luận")}
        className="flex h-11 w-full items-center rounded-2xl bg-surface-secondary px-4 text-left text-sm text-muted-foreground"
      >
        Đăng nhập để viết bình luận…
      </button>
    );
  }

  const submit = async () => {
    if (!text.trim() && !image) return;
    setBusy(true);
    try {
      let imageUrl: string | null = null;
      if (image) {
        const sizeError = checkUploadSize(image, "commentImage");
        if (sizeError) throw new Error(sizeError);
        imageUrl = await api.uploadCommentImage({ fileName: image.name, contentType: image.type, base64Data: await fileToBase64(image) });
      }
      await api.addComment(postId, text.trim(), replyTo?.id, imageUrl);
      setText("");
      setImage(null);
      onCancelReply();
      onPosted();
    } catch (error) {
      toast.show(errorMessage(error), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      className="flex items-start gap-3"
    >
      <Avatar src={user.avatarUrl} name={user.fullName} size={36} />
      <div className="min-w-0 flex-1">
        {replyTo ? (
          <p className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
            Đang trả lời <strong>{replyTo.author.displayName}</strong>
            <button type="button" onClick={onCancelReply} className="font-semibold text-primary hover:underline">
              Hủy
            </button>
          </p>
        ) : null}
        <div className="flex items-end gap-1 rounded-2xl bg-surface-secondary px-3 py-1.5 focus-within:ring-2 focus-within:ring-primary/30">
          <label htmlFor="comment-input" className="sr-only">
            Viết bình luận
          </label>
          <textarea
            id="comment-input"
            ref={inputRef}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void submit();
              }
            }}
            placeholder={replyTo ? "Viết câu trả lời…" : "Viết bình luận…"}
            className="max-h-40 min-h-9 flex-1 resize-none bg-transparent py-1.5 text-sm outline-none placeholder:text-muted-foreground"
          />
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => setImage(e.target.files?.[0] || null)} />
          <IconButton icon="camera" label="Đính kèm ảnh" size={18} onClick={() => fileRef.current?.click()} />
          <IconButton icon="send" label="Gửi bình luận" size={18} type="submit" disabled={busy || (!text.trim() && !image)} className="text-primary" />
        </div>
        {image ? (
          <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
            <Icon name="image" size={14} /> {image.name}
            <button type="button" onClick={() => setImage(null)} className="font-semibold text-danger">
              Bỏ
            </button>
          </p>
        ) : null}
      </div>
    </form>
  );
}
