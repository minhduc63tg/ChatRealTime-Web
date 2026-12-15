"use client";

import Link from "next/link";
import { Avatar, Card } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { RelativeTime } from "@/components/ui/RelativeTime";
import { RichText } from "./RichText";
import { PostMedia } from "./PostMedia";
import { PostActions } from "./PostActions";
import { PostMenu } from "./PostMenu";
import { usePostPatch } from "@/lib/post-store";
import type { PublicAuthor, PublicPost } from "@/shared/types";

export const authorHref = (author: Pick<PublicAuthor, "username">) => (author.username ? `/@${author.username}` : "#");

/**
 * Thẻ bài viết. Là Client Component nhưng vẫn được render sẵn HTML phía server (SSR/ISR):
 * HTML ngữ nghĩa (<article>, <time>, liên kết tác giả/hashtag là <a> thật).
 */
export function PostCard({
  post,
  priority,
  headingLevel = "h2",
  linkToDetail = true,
}: {
  post: PublicPost;
  priority?: boolean;
  headingLevel?: "h2" | "h3";
  linkToDetail?: boolean;
}) {
  const patch = usePostPatch(post.id);
  if (patch.deleted) return null;
  const content = patch.content ?? post.content;
  const mediaUrl = patch.mediaUrl !== undefined ? patch.mediaUrl : post.mediaUrl;
  const visibility = patch.visibility ?? post.visibility;
  const detailHref = `/p/${post.path}`;
  const Heading = headingLevel;
  const shared = post.sharedPost;

  return (
    <Card as="article" className="p-4" aria-labelledby={`post-${post.id}-author`}>
      <header className="flex items-start gap-3">
        <Link href={authorHref(post.author)} tabIndex={-1} aria-hidden="true">
          <Avatar src={post.author.avatarUrl} name={post.author.displayName} size={44} priority={priority} />
        </Link>
        <div className="min-w-0 flex-1">
          <Heading id={`post-${post.id}-author`} className="text-[15px] leading-tight font-bold">
            <Link href={authorHref(post.author)} className="hover:underline">
              {post.author.displayName}
            </Link>
            {shared ? <span className="font-normal text-muted-foreground"> đã chia sẻ một bài viết</span> : null}
          </Heading>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
            {post.author.username ? <span className="truncate">@{post.author.username}</span> : null}
            <span aria-hidden="true">·</span>
            {linkToDetail ? (
              <Link href={detailHref} className="hover:underline">
                <RelativeTime date={post.createdAt} />
              </Link>
            ) : (
              <RelativeTime date={post.createdAt} />
            )}
            <span aria-hidden="true">·</span>
            <Icon
              name={visibility === "private" ? "lock" : visibility === "friends" ? "friends" : "globe"}
              size={13}
              label={visibility === "private" ? "Chỉ mình tôi" : visibility === "friends" ? "Bạn bè" : "Công khai"}
            />
          </p>
        </div>
        <PostMenu post={post} content={content} visibility={visibility} />
      </header>

      {content ? <RichText text={content} className="mt-3 text-[15px] leading-relaxed break-words whitespace-pre-wrap" /> : null}
      {mediaUrl ? (
        <div className="mt-3">
          <PostMedia url={mediaUrl} alt={content ? content.slice(0, 120) : `Ảnh của ${post.author.displayName}`} priority={priority} />
        </div>
      ) : null}

      {shared ? (
        <div className="mt-3 rounded-2xl border border-border p-3">
          {shared.unavailable ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Icon name="lock" size={16} /> Bài viết gốc không còn khả dụng.
            </p>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <Avatar src={shared.author.avatarUrl} name={shared.author.displayName} size={28} />
                <Link href={authorHref(shared.author)} className="text-sm font-bold hover:underline">
                  {shared.author.displayName}
                </Link>
                <Link href={`/p/${shared.path}`} className="text-xs text-muted-foreground hover:underline">
                  <RelativeTime date={shared.createdAt} />
                </Link>
              </div>
              {shared.content ? <RichText text={shared.content} className="mt-2 line-clamp-6 text-sm leading-relaxed break-words whitespace-pre-wrap" /> : null}
              {shared.mediaUrl ? (
                <div className="mt-2">
                  <PostMedia url={shared.mediaUrl} alt={shared.content?.slice(0, 120) || "Ảnh bài viết gốc"} />
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : null}

      <PostActions post={post} commentHref={`${detailHref}#binh-luan`} />
    </Card>
  );
}
