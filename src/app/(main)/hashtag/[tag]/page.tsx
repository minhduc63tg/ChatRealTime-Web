import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { fetchHashtagPosts } from "@/lib/public-api";
import { absoluteUrl, SITE_NAME } from "@/lib/config";
import { breadcrumbJsonLd, jsonLd, NOINDEX, pageParam } from "@/lib/seo";
import { normalizeHashtag } from "@/shared/slugify";
import { formatCount } from "@/shared/format";
import { Card, EmptyState } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { Pagination } from "@/components/ui/Pagination";
import { PostCard } from "@/components/post/PostCard";
import { ViewerState } from "@/components/post/ViewerState";

export const revalidate = 60;

type Props = { params: Promise<{ tag: string }>; searchParams: Promise<{ page?: string }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ tag: raw }, sp] = await Promise.all([params, searchParams]);
  const tag = normalizeHashtag(decodeURIComponent(raw));
  if (!tag) return { title: "Hashtag không hợp lệ", robots: NOINDEX };
  const page = pageParam(sp.page);
  const data = await fetchHashtagPosts(tag, page);
  const path = `/hashtag/${tag}${page > 1 ? `?page=${page}` : ""}`;
  const title = `#${tag}${page > 1 ? ` – Trang ${page}` : ""}`;
  const description = `${formatCount(data?.total || 0)} bài viết công khai gắn hashtag #${tag} trên ${SITE_NAME}. Xem ảnh, chia sẻ và thảo luận mới nhất.`;
  return {
    title,
    description,
    alternates: { canonical: absoluteUrl(path) },
    // Trang rỗng (hashtag chưa có bài) không index để tránh "nội dung mỏng".
    robots: data && data.total > 0 ? { index: true, follow: true } : NOINDEX,
    openGraph: { url: absoluteUrl(path), title: `#${tag} · ${SITE_NAME}`, description },
  };
}

export default async function HashtagPage({ params, searchParams }: Props) {
  const [{ tag: raw }, sp] = await Promise.all([params, searchParams]);
  const decoded = decodeURIComponent(raw);
  const tag = normalizeHashtag(decoded);
  if (!tag) notFound();
  const page = pageParam(sp.page);
  if (decoded !== tag) permanentRedirect(`/hashtag/${tag}${page > 1 ? `?page=${page}` : ""}`);
  const data = await fetchHashtagPosts(tag, page);
  if (!data || (page > 1 && !data.posts.length)) notFound();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd(
          breadcrumbJsonLd([
            { name: SITE_NAME, path: "/" },
            { name: "Khám phá", path: "/explore" },
            { name: `#${tag}`, path: `/hashtag/${tag}` },
          ]),
        )}
      />
      <Card as="section" className="mb-4 flex items-center gap-4 p-5">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-gradient text-white">
          <Icon name="hashtag" size={28} />
        </span>
        <div>
          <h1 className="text-2xl font-extrabold">#{tag}</h1>
          <p className="text-sm text-muted-foreground">{formatCount(data.total)} bài viết công khai</p>
        </div>
      </Card>
      {data.posts.length ? (
        <div className="flex flex-col gap-4">
          {data.posts.map((post, index) => (
            <PostCard key={post.id} post={post} priority={index === 0} />
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState icon="hashtag" title={`Chưa có bài viết nào với #${tag}`} description="Hãy là người đầu tiên đăng bài với hashtag này." />
        </Card>
      )}
      <Pagination basePath={`/hashtag/${tag}`} page={page} totalPages={data.totalPages} />
      <ViewerState endpoint={`/public/hashtags/${tag}/posts?page=${page}&limit=10`} />
    </>
  );
}
