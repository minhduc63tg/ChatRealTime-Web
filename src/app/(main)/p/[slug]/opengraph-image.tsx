import { fetchPost } from "@/lib/public-api";
import { OG_SIZE, renderOgCard } from "@/lib/og";
import { parsePostSegment } from "@/shared/slugify";
import { getInitials } from "@/shared/format";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Bài viết trên ZChat";
export const revalidate = 300;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const parsed = parsePostSegment(slug);
  const post = parsed ? await fetchPost(parsed.id) : null;
  if (!post) return renderOgCard({ title: "ZChat", subtitle: "Bài viết không còn khả dụng" });
  return renderOgCard({
    title: post.author.displayName,
    subtitle: post.author.username ? `@${post.author.username}` : undefined,
    body: post.content || (post.mediaUrl ? "Đã chia sẻ một ảnh/video" : "Bài viết trên ZChat"),
    avatarUrl: post.author.avatarUrl,
    initials: getInitials(post.author.displayName),
    badge: post.hashtags[0] ? `#${post.hashtags[0]}` : undefined,
  });
}
