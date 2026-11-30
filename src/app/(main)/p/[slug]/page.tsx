import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { fetchComments, fetchPost } from "@/lib/public-api";
import { absoluteUrl, SITE_NAME } from "@/lib/config";
import { breadcrumbJsonLd, jsonLd, NOINDEX, postDescription, postJsonLd, postTitle } from "@/lib/seo";
import { parsePostSegment } from "@/shared/slugify";
import { PostCard } from "@/components/post/PostCard";
import { CommentsSection } from "@/components/post/CommentsSection";
import { ViewerState } from "@/components/post/ViewerState";
import { Icon } from "@/components/ui/Icon";

/** ISR: render lần đầu khi có người truy cập, làm mới tối đa 60s/lần (hoặc ngay khi backend báo sửa/xóa). */
export const revalidate = 60;
export async function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  const parsed = parsePostSegment(slug);
  if (!parsed) return null;
  const post = await fetchPost(parsed.id);
  return post ? { post, parsed } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) return { title: "Không tìm thấy bài viết", robots: NOINDEX };
  const { post } = data;
  const url = absoluteUrl(`/p/${post.path}`);
  const title = postTitle(post);
  const description = postDescription(post);
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: post.isIndexable ? { index: true, follow: true, "max-image-preview": "large" } : NOINDEX,
    openGraph: {
      type: "article",
      url,
      title,
      description,
      siteName: SITE_NAME,
      publishedTime: post.createdAt,
      modifiedTime: post.updatedAt,
      authors: post.author.username ? [absoluteUrl(`/@${post.author.username}`)] : undefined,
      tags: post.hashtags,
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function PostPage({ params }: Props) {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) notFound();
  const { post, parsed } = data;
  // Sai slug (nội dung đã sửa, link cũ, thiếu slug) → chuyển hướng vĩnh viễn về URL chuẩn.
  if (decodeURIComponent(slug) !== post.path) permanentRedirect(`/p/${post.path}`);
  void parsed;

  const comments = await fetchComments(post.id).catch(() => ({ comments: [], total: 0, page: 1, totalPages: 1, limit: 30 }));
  const url = absoluteUrl(`/p/${post.path}`);
  const authorPath = post.author.username ? `/@${post.author.username}` : "/";

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(postJsonLd(post, url))} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd(
          breadcrumbJsonLd([
            { name: SITE_NAME, path: "/" },
            { name: post.author.displayName, path: authorPath },
            { name: "Bài viết", path: `/p/${post.path}` },
          ]),
        )}
      />
      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1 text-sm text-muted-foreground">
        <Link href="/" className="hover:underline">
          Trang chủ
        </Link>
        <Icon name="forward" size={14} />
        <Link href={authorPath} className="truncate hover:underline">
          {post.author.displayName}
        </Link>
        <Icon name="forward" size={14} />
        <span aria-current="page">Bài viết</span>
      </nav>
      <h1 className="sr-only">{postTitle(post)}</h1>
      <PostCard post={post} priority linkToDetail={false} />
      <ViewerState endpoint={`/public/posts/${post.id}`} />
      <CommentsSection postId={post.id} postAuthorId={post.author.userId} initial={comments} />
    </>
  );
}
