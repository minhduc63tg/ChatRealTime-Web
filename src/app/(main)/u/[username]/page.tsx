import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { fetchProfile, fetchUserPosts } from "@/lib/public-api";
import { absoluteUrl, SITE_NAME } from "@/lib/config";
import { breadcrumbJsonLd, jsonLd, NOINDEX, pageParam, profileJsonLd } from "@/lib/seo";
import { Avatar, Card, EmptyState } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { Pagination } from "@/components/ui/Pagination";
import { PostCard } from "@/components/post/PostCard";
import { ViewerState } from "@/components/post/ViewerState";
import { ProfileActions } from "@/components/profile/ProfileActions";
import { formatCount } from "@/shared/format";

/** URL canonical là /@username (next.config rewrite /@:username → /u/:username). */
export const revalidate = 60;

type Props = { params: Promise<{ username: string }>; searchParams: Promise<{ page?: string }> };

const clean = (raw: string) => decodeURIComponent(raw).replace(/^@+/, "").toLowerCase();

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ username }, sp] = await Promise.all([params, searchParams]);
  const profile = await fetchProfile(clean(username));
  if (!profile || !profile.username) return { title: "Không tìm thấy người dùng", robots: NOINDEX };
  const page = pageParam(sp.page);
  const path = `/@${profile.username}${page > 1 ? `?page=${page}` : ""}`;
  const title = `${profile.displayName} (@${profile.username})${page > 1 ? ` – Trang ${page}` : ""}`;
  const description = `Xem trang cá nhân và ${formatCount(profile.postCount)} bài viết công khai của ${profile.displayName} (@${profile.username}) trên ${SITE_NAME}.`;
  return {
    title,
    description,
    alternates: { canonical: absoluteUrl(path) },
    robots: profile.allowSearchIndexing ? { index: true, follow: true } : NOINDEX,
    openGraph: { type: "profile", url: absoluteUrl(path), title, description, username: profile.username },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function ProfilePage({ params, searchParams }: Props) {
  const [{ username }, sp] = await Promise.all([params, searchParams]);
  const key = clean(username);
  const profile = await fetchProfile(key);
  if (!profile || !profile.username) notFound();
  const page = pageParam(sp.page);
  // Chữ hoa, có "@" hoặc username cũ → chuyển về URL chuẩn /@username (chữ thường).
  if (decodeURIComponent(username) !== profile.username) {
    permanentRedirect(`/@${profile.username}${page > 1 ? `?page=${page}` : ""}`);
  }
  const { posts, totalPages } = await fetchUserPosts(profile.username, page);
  if (page > 1 && !posts.length) notFound();

  return (
    <>
      {profile.allowSearchIndexing ? (
        <>
          <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(profileJsonLd(profile))} />
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={jsonLd(
              breadcrumbJsonLd([
                { name: SITE_NAME, path: "/" },
                { name: profile.displayName, path: `/@${profile.username}` },
              ]),
            )}
          />
        </>
      ) : null}
      <Card as="section" className="overflow-hidden" aria-labelledby="profile-name">
        <div className="h-28 bg-accent-gradient sm:h-36" aria-hidden="true" />
        <div className="px-5 pb-5">
          <div className="-mt-12 flex flex-wrap items-end justify-between gap-3">
            <Avatar src={profile.avatarUrl} name={profile.displayName} size={104} priority className="rounded-full ring-4 ring-surface" />
            <ProfileActions userId={profile.userId} username={profile.username} displayName={profile.displayName} />
          </div>
          <h1 id="profile-name" className="mt-3 flex items-center gap-1.5 text-2xl font-extrabold">
            {profile.displayName}
            {profile.isVerified ? <Icon name="checkCircle" active size={20} className="text-primary" label="Đã xác minh" /> : null}
          </h1>
          <p className="text-[15px] text-muted-foreground">@{profile.username}</p>
          <p className="mt-3 text-sm">
            <strong>{formatCount(profile.postCount)}</strong> <span className="text-muted-foreground">bài viết công khai</span>
          </p>
        </div>
      </Card>

      <h2 className="mt-6 mb-3 px-1 text-lg font-bold">Bài viết</h2>
      {posts.length ? (
        <div className="flex flex-col gap-4">
          {posts.map((post, index) => (
            <PostCard key={post.id} post={post} priority={index === 0} />
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState icon="document" title="Chưa có bài viết công khai" />
        </Card>
      )}
      <Pagination basePath={`/@${profile.username}`} page={page} totalPages={totalPages} />
      <ViewerState endpoint={`/public/users/${profile.username}/posts?page=${page}&limit=10`} />
    </>
  );
}
