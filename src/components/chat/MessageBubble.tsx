"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar, cn } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { RichText } from "@/components/post/RichText";
import { REACTIONS, formatBytes, formatClock, reactionEmoji } from "@/shared/format";
import { resolveAssetUrl } from "@/shared/mappers";
import type { Message } from "@/shared/types";

export type BubbleActions = {
  onReact: (m: Message, type: string | null) => void;
  onReply: (m: Message) => void;
  onForward: (m: Message) => void;
  onPin: (m: Message) => void;
  onRecall: (m: Message) => void;
  onDeleteForMe: (m: Message) => void;
  onTranslate: (m: Message) => void;
};

const STATUS_LABEL: Record<string, string> = { sent: "Đã gửi", delivered: "Đã nhận", seen: "Đã xem" };

/** Nội dung theo loại tin: văn bản/link, ảnh, video, tệp, nhãn dán, bài viết chia sẻ. */
function MessageContent({ m, mine }: { m: Message; mine: boolean }) {
  if (m.isRecalled) return <p className="text-sm italic opacity-70">Tin nhắn đã được thu hồi</p>;
  const caption = m.content && !["image", "video", "file"].includes(m.type) ? null : m.content;
  switch (m.type) {
    case "image":
      return (
        <>
          <a href={m.mediaUrl} target="_blank" rel="noopener noreferrer" className="block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.mediaUrl} alt={m.fileName || "Ảnh"} loading="lazy" className="max-h-80 max-w-full rounded-2xl object-cover" />
          </a>
          {caption ? <p className="mt-1 px-1 text-[15px] break-words whitespace-pre-wrap">{caption}</p> : null}
        </>
      );
    case "video":
      return <video src={m.mediaUrl} controls preload="metadata" className="max-h-80 max-w-full rounded-2xl bg-black" />;
    case "file":
      return (
        <a href={m.mediaUrl} target="_blank" rel="noopener noreferrer" download={m.fileName || true} className="flex min-w-52 items-center gap-3">
          <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", mine ? "bg-white/20" : "bg-primary-soft text-primary")}>
            <Icon name="document" size={22} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{m.fileName || "Tệp đính kèm"}</span>
            <span className="text-xs opacity-75">{formatBytes(m.fileSize)} · Tải xuống</span>
          </span>
        </a>
      );
    case "sticker":
      return <span className="text-5xl leading-none">{m.meta?.sticker || m.content}</span>;
    case "share_post": {
      const meta = m.meta || {};
      const media = resolveAssetUrl(meta.postMediaUrl);
      return (
        <div className="flex flex-col gap-1">
          {m.content ? <p className="text-[15px] break-words whitespace-pre-wrap">{m.content}</p> : null}
          <Link href={`/p/${meta.postId}`} className={cn("block overflow-hidden rounded-2xl border", mine ? "border-white/30 bg-white/10" : "border-border bg-surface")}>
            {media ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={media} alt="" className="max-h-40 w-full object-cover" />
            ) : null}
            <span className="block p-2.5">
              <span className="block text-xs font-bold">{meta.postAuthor || "Bài viết"}</span>
              <span className="line-clamp-2 block text-sm opacity-90">
                {meta.restricted ? "🔒 Bài viết giới hạn người xem — mở để xem nếu bạn có quyền" : meta.postContent || "Xem bài viết"}
              </span>
            </span>
          </Link>
        </div>
      );
    }
    default:
      return <RichText text={m.content} className="text-[15px] leading-relaxed break-words whitespace-pre-wrap [&_a]:underline" />;
  }
}

export function MessageBubble({
  m,
  mine,
  showAvatar,
  showName,
  showStatus,
  actions,
  translation,
}: {
  m: Message;
  mine: boolean;
  showAvatar: boolean;
  showName: boolean;
  showStatus: boolean;
  actions: BubbleActions;
  /** Bản dịch AI (đang dịch: chuỗi rỗng). */
  translation?: string;
}) {
  const [menu, setMenu] = useState(false);
  const [picker, setPicker] = useState(false);
  const isMedia = !m.isRecalled && ["image", "video", "sticker"].includes(m.type);
  const viewerReaction = m.reactions.find((r) => r.viewerReacted)?.type || null;

  if (m.type === "system" || m.type === "call") {
    return <p className="my-2 text-center text-xs text-muted-foreground">{m.content || "Cuộc gọi"}</p>;
  }

  return (
    <div className={cn("group flex items-end gap-2", mine ? "flex-row-reverse" : "flex-row")} onMouseLeave={() => setPicker(false)}>
      <span className="w-8 shrink-0">{!mine && showAvatar ? <Avatar src={m.senderAvatar} name={m.senderName} size={32} /> : null}</span>
      <div className={cn("flex max-w-[78%] flex-col", mine ? "items-end" : "items-start")}>
        {showName && !mine ? <span className="mb-0.5 px-2 text-xs font-semibold text-muted-foreground">{m.senderName}</span> : null}
        {m.replyTo ? (
          <div className={cn("mb-0.5 max-w-full rounded-2xl border-l-4 border-primary bg-surface-secondary px-3 py-1.5 text-xs", mine && "text-right")}>
            <span className="font-semibold">{m.replyTo.senderName}</span>
            <span className="line-clamp-1 block text-muted-foreground">{m.replyTo.content || "Tệp đính kèm"}</span>
          </div>
        ) : null}
        <div className="relative flex items-center gap-1">
          <div
            title={formatClock(m.createdAt)}
            className={cn(
              isMedia ? "" : "rounded-3xl px-3.5 py-2",
              !isMedia && (mine ? "bg-accent-gradient text-white" : "bg-surface-secondary text-foreground"),
              m.isRecalled && "!bg-none border border-border bg-transparent text-muted-foreground",
              m.isPinned && "ring-2 ring-warning/60",
            )}
          >
            <MessageContent m={m} mine={mine} />
          </div>
          {!m.isRecalled ? (
            <div className={cn("absolute top-1/2 flex -translate-y-1/2 items-center gap-0.5 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100", mine ? "right-full mr-1" : "left-full ml-1")}>
              <button type="button" aria-label="Thả cảm xúc" onClick={() => setPicker((v) => !v)} className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-surface-secondary">
                <Icon name="emoji" size={18} />
              </button>
              <button type="button" aria-label="Trả lời" onClick={() => actions.onReply(m)} className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-surface-secondary">
                <Icon name="reply" size={18} />
              </button>
              <div className="relative">
                <button type="button" aria-label="Thao tác khác" aria-haspopup="menu" onClick={() => setMenu((v) => !v)} className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-surface-secondary">
                  <Icon name="more" size={18} />
                </button>
                {menu ? (
                  <div role="menu" onMouseLeave={() => setMenu(false)} className={cn("absolute bottom-full z-30 mb-1 w-44 overflow-hidden rounded-2xl border border-border bg-surface-elevated py-1 shadow-xl", mine ? "right-0" : "left-0")}>
                    {[
                      ...(m.content && ["text", "link"].includes(m.type) ? [{ label: "Dịch (AI)", run: () => actions.onTranslate(m) }] : []),
                      { label: "Chuyển tiếp", run: () => actions.onForward(m) },
                      { label: m.isPinned ? "Bỏ ghim" : "Ghim", run: () => actions.onPin(m) },
                      ...(m.content ? [{ label: "Sao chép", run: () => void navigator.clipboard.writeText(m.content) }] : []),
                      ...(mine ? [{ label: "Thu hồi", run: () => actions.onRecall(m), danger: true }] : []),
                      { label: "Xóa ở phía tôi", run: () => actions.onDeleteForMe(m), danger: true },
                    ].map((item) => (
                      <button
                        key={item.label}
                        role="menuitem"
                        type="button"
                        onClick={() => {
                          setMenu(false);
                          item.run();
                        }}
                        className={cn("block w-full px-3 py-2 text-left text-sm hover:bg-surface-secondary", "danger" in item && item.danger && "text-danger")}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
          {picker ? (
            <div role="toolbar" aria-label="Chọn cảm xúc" className={cn("absolute bottom-full z-30 mb-1 flex gap-0.5 rounded-full border border-border bg-surface-elevated p-1 shadow-xl", mine ? "right-0" : "left-0")}>
              {REACTIONS.map((r) => (
                <button
                  key={r.type}
                  type="button"
                  aria-label={r.label}
                  title={r.label}
                  onClick={() => {
                    setPicker(false);
                    actions.onReact(m, viewerReaction === r.type ? null : r.type);
                  }}
                  className={cn("flex h-9 w-9 items-center justify-center rounded-full text-xl transition hover:scale-125", viewerReaction === r.type && "bg-primary-soft")}
                >
                  {r.emoji}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        {translation !== undefined ? (
          <p className={cn("mt-1 max-w-full rounded-2xl border border-dashed border-border px-3 py-1.5 text-sm", mine && "text-right")}>
            <span className="mr-1 inline-flex align-middle text-primary">
              <Icon name="sparkles" size={13} />
            </span>
            {translation || "Đang dịch…"}
          </p>
        ) : null}
        {m.reactions.length ? (
          <button
            type="button"
            onClick={() => actions.onReact(m, viewerReaction ? null : "like")}
            aria-label={`Cảm xúc: ${m.reactions.map((r) => `${r.count} ${r.type}`).join(", ")}`}
            className={cn("-mt-1.5 flex items-center gap-0.5 rounded-full border border-border bg-surface px-1.5 py-0.5 text-xs shadow-sm", viewerReaction && "border-primary")}
          >
            {m.reactions.slice(0, 3).map((r) => (
              <span key={r.type}>{reactionEmoji(r.type)}</span>
            ))}
            <span className="font-semibold">{m.reactions.reduce((sum, r) => sum + r.count, 0)}</span>
          </button>
        ) : null}
        {showStatus ? <span className="mt-0.5 px-2 text-[11px] text-muted-foreground">{STATUS_LABEL[m.status] || "Đã gửi"}</span> : null}
      </div>
    </div>
  );
}
