import Link from "next/link";
import { Fragment } from "react";
import { normalizeHashtag } from "@/shared/slugify";

const TOKEN = /(https?:\/\/[^\s<]+)|(^|[\s(\[{,.;:!?"'])#([\p{L}\p{N}_]{2,60})|(^|[\s(])@([a-z0-9._]{3,30})/giu;

/**
 * Nội dung bài viết: hashtag và @username là thẻ <a> thật (liên kết nội bộ cho SEO),
 * URL ngoài có rel="nofollow ugc noopener". Không dùng dangerouslySetInnerHTML.
 */
export function RichText({ text, className }: { text: string; className?: string }) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const match of String(text || "").matchAll(TOKEN)) {
    const index = match.index ?? 0;
    const [full, url, hashPrefix, hashTag, mentionPrefix, mention] = match;
    const prefix = hashPrefix ?? mentionPrefix ?? "";
    const start = index + prefix.length;
    if (start > last) parts.push(text.slice(last, start));
    if (url) {
      const clean = url.replace(/[),.;!?]+$/, "");
      parts.push(
        <a key={key++} href={clean} target="_blank" rel="nofollow ugc noopener noreferrer" className="font-medium text-primary break-all hover:underline">
          {clean.replace(/^https?:\/\//, "")}
        </a>,
      );
      last = index + clean.length;
      continue;
    }
    if (hashTag) {
      const tag = normalizeHashtag(hashTag);
      parts.push(
        tag ? (
          <Link key={key++} href={`/hashtag/${tag}`} className="font-semibold text-primary hover:underline">
            #{hashTag}
          </Link>
        ) : (
          <Fragment key={key++}>#{hashTag}</Fragment>
        ),
      );
    } else if (mention) {
      parts.push(
        <Link key={key++} href={`/@${mention.toLowerCase()}`} className="font-semibold text-primary hover:underline">
          @{mention}
        </Link>,
      );
    }
    last = index + full.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <div className={className ?? "text-[15px] leading-relaxed break-words whitespace-pre-wrap"}>{parts}</div>;
}
