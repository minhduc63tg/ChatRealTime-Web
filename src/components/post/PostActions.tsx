"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/components/ui/primitives";
import { Dialog } from "@/components/ui/Dialog";
import { Button, Textarea } from "@/components/ui/primitives";
import { useAuth } from "@/components/providers/AuthProvider";
import { errorMessage, useToast } from "@/components/providers/ToastProvider";
import { useLoginPrompt } from "./LoginPrompt";
import { api } from "@/lib/client-api";
import { ensureSavedLoaded, patchFromPost, patchPost, usePostPatch } from "@/lib/post-store";
import { REACTIONS, formatCount, reactionEmoji } from "@/shared/format";
import type { PublicPost } from "@/shared/types";

/** Thanh tương tác của bài: cảm xúc, bình luận, chia sẻ, lưu. Khách bấm → hộp gợi ý đăng nhập. */
export function PostActions({ post, commentHref }: { post: PublicPost; commentHref: string }) {
  const { user } = useAuth();
  const prompt = useLoginPrompt();
  const toast = useToast();
  const patch = usePostPatch(post.id);
  const viewerReaction = patch.viewerReaction !== undefined ? patch.viewerReaction : post.viewerReaction;
  const reactionCount = patch.reactionCount ?? post.reactionCount;
  const commentCount = patch.commentCount ?? post.commentCount;
  const saved = Boolean(patch.saved);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (user) void ensureSavedLoaded();
  }, [user]);

  const react = async (type: string | null) => {
    if (!user) return prompt("bày tỏ cảm xúc");
    if (busy) return;
    setPickerOpen(false);
    const prev = { viewerReaction, reactionCount };
    // Cập nhật lạc quan, lỗi thì hoàn tác.
    patchPost(post.id, {
      viewerReaction: type,
      reactionCount: Math.max(0, reactionCount + (type && !viewerReaction ? 1 : !type && viewerReaction ? -1 : 0)),
    });
    setBusy(true);
    try {
      const updated = type ? await api.reactPost(post.id, type) : await api.unreactPost(post.id);
      patchPost(post.id, { viewerReaction: updated.viewerReaction, reactionCount: updated.reactionCount });
    } catch (error) {
      patchPost(post.id, prev);
      toast.show(errorMessage(error), "error");
    } finally {
      setBusy(false);
    }
  };

  const toggleSave = async () => {
    if (!user) return prompt("lưu bài viết");
    patchPost(post.id, { saved: !saved });
    try {
      if (saved) await api.unsavePost(post.id);
      else await api.savePost(post.id);
      toast.show(saved ? "Đã bỏ lưu bài viết" : "Đã lưu bài viết", "success");
    } catch (error) {
      patchPost(post.id, { saved });
      toast.show(errorMessage(error), "error");
    }
  };

  const current = REACTIONS.find((r) => r.type === viewerReaction);

  return (
    <div className="mt-3">
      {reactionCount || commentCount ? (
        <div className="mb-2 flex items-center justify-between text-sm text-muted-foreground">
          <span>{reactionCount ? `${reactionEmoji(viewerReaction || "like")} ${formatCount(reactionCount)}` : ""}</span>
          {commentCount ? (
            <Link href={commentHref} className="hover:underline">
              {formatCount(commentCount)} bình luận
            </Link>
          ) : null}
        </div>
      ) : null}
      <div className="flex items-center gap-1 border-t border-border pt-2">
        <div
          className="relative flex-1"
          onMouseEnter={() => {
            if (hoverTimer.current) clearTimeout(hoverTimer.current);
            hoverTimer.current = setTimeout(() => setPickerOpen(true), 450);
          }}
          onMouseLeave={() => {
            if (hoverTimer.current) clearTimeout(hoverTimer.current);
            hoverTimer.current = setTimeout(() => setPickerOpen(false), 300);
          }}
        >
          <button
            type="button"
            onClick={() => void react(viewerReaction ? null : "like")}
            aria-pressed={Boolean(viewerReaction)}
            className={cn(
              "flex h-10 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold transition hover:bg-surface-secondary",
              viewerReaction ? "text-primary" : "text-muted-foreground",
            )}
          >
            {current ? <span aria-hidden="true">{current.emoji}</span> : <Icon name="like" size={19} />}
            {current?.label || "Thích"}
          </button>
          {pickerOpen ? (
            <div role="toolbar" aria-label="Chọn cảm xúc" className="absolute bottom-full left-0 z-20 mb-1 flex gap-1 rounded-full border border-border bg-surface-elevated p-1.5 shadow-xl">
              {REACTIONS.map((r) => (
                <button
                  key={r.type}
                  type="button"
                  title={r.label}
                  aria-label={r.label}
                  onClick={() => void react(r.type)}
                  className="flex h-10 w-10 items-center justify-center rounded-full text-2xl transition hover:scale-125"
                >
                  {r.emoji}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => setPickerOpen((v) => !v)}
          aria-label="Chọn cảm xúc khác"
          className="flex h-10 w-8 items-center justify-center rounded-xl text-muted-foreground hover:bg-surface-secondary md:hidden"
        >
          <Icon name="down" size={16} />
        </button>
        <Link href={commentHref} className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-semibold text-muted-foreground hover:bg-surface-secondary">
          <Icon name="comment" size={19} /> Bình luận
        </Link>
        <button
          type="button"
          onClick={() => setShareOpen(true)}
          className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-semibold text-muted-foreground hover:bg-surface-secondary"
        >
          <Icon name="share" size={19} /> Chia sẻ
        </button>
        <button
          type="button"
          onClick={() => void toggleSave()}
          aria-pressed={saved}
          aria-label={saved ? "Bỏ lưu bài viết" : "Lưu bài viết"}
          className={cn("flex h-10 w-10 items-center justify-center rounded-xl hover:bg-surface-secondary", saved ? "text-primary" : "text-muted-foreground")}
        >
          <Icon name="bookmark" size={19} active={saved} />
        </button>
      </div>
      <ShareDialog post={post} open={shareOpen} onClose={() => setShareOpen(false)} />
    </div>
  );
}

function ShareDialog({ post, open, onClose }: { post: PublicPost; open: boolean; onClose: () => void }) {
  const { user } = useAuth();
  const prompt = useLoginPrompt();
  const toast = useToast();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const url = typeof window !== "undefined" ? `${window.location.origin}/p/${post.path}` : `/p/${post.path}`;

  const copy = async () => {
    try {
      if (navigator.share) await navigator.share({ url, title: `Bài viết của ${post.author.displayName}` });
      else {
        await navigator.clipboard.writeText(url);
        toast.show("Đã sao chép liên kết", "success");
      }
      onClose();
    } catch {
      /* người dùng hủy */
    }
  };

  const shareToFeed = async () => {
    if (!user) return prompt("chia sẻ bài viết");
    setBusy(true);
    try {
      const created = await api.createPost({ content: text, sharedPostId: post.sharedPost && !post.sharedPost.unavailable ? post.sharedPost.id : post.id, visibility: "public" });
      patchFromPost(created);
      toast.show("Đã chia sẻ lên trang của bạn", "success");
      setText("");
      onClose();
      window.dispatchEvent(new CustomEvent("zc:post-created", { detail: created }));
    } catch (error) {
      toast.show(errorMessage(error), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title="Chia sẻ bài viết" size="sm">
      <div className="flex flex-col gap-3">
        <Button variant="secondary" leftIcon="link" onClick={() => void copy()} fullWidth>
          Sao chép liên kết
        </Button>
        {post.isPublic || post.visibility === "public" ? (
          <>
            <Textarea placeholder="Nói gì đó về bài viết này…" value={text} onChange={(e) => setText(e.target.value)} aria-label="Lời nhắn khi chia sẻ" />
            <Button leftIcon="share" onClick={() => void shareToFeed()} loading={busy} fullWidth>
              Chia sẻ lên trang cá nhân
            </Button>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Bài không công khai (bạn bè/riêng tư) không thể chia sẻ lại.</p>
        )}
      </div>
    </Dialog>
  );
}
