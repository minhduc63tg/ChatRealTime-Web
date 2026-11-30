import type { Metadata } from "next";
import Link from "next/link";
import { fetchLatestPublic, fetchTrending, searchPublic } from "@/lib/public-api";
import { absoluteUrl, SITE_NAME } from "@/lib/config";
import { pageParam } from "@/lib/seo";
import { formatCount } from "@/shared/format";
import { Avatar, Card, Chip, EmptyState, cn } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { Pagination } from "@/components/ui/Pagination";
import { PostCard } from "@/components/post/PostCard";
import { ViewerState } from "@/components/post/ViewerState";

export const revalidate = 60;

type Props = { searchParams: Promise<{ q?: string; type?: string; page?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const sp = await searchParams;
  const q = String(sp.q || "").trim();
  if (q) {
    // Trang kết quả tìm kiếm không index (tránh trùng lặp/nội dung mỏng), nhưng vẫn cho đi theo liên kết.
    return { title: `Tìm “${q}”`, robots: { index: false, follow: true } };
  }
  return {
    title: "Khám phá",
    description: `Khám phá bài viết công khai mới nhất và hashtag đang thịnh hành trên ${SITE_NAME}.`,
    alternates: { canonical: absoluteUrl("/explore") },
  };
}

export default async function ExplorePage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = String(sp.q || "").trim().slice(0, 100);
  const type = sp.type === "users" ? "users" : "posts";
  const page = pageParam(sp.page);

  return (
    <>
      <h1 className="mb-3 px-1 text-2xl font-extrabold">{q ? `Kết quả cho “${q}”` : "Khám phá"}</h1>
      <form action="/explore" role="search" className="mb-4 flex h-12 items-center gap-2 rounded-2xl border border-border bg-surface px-4 focus-within:ring-2 focus-within:ring-primary/30">
        <Icon name="search" size={18} className="text-muted-foreground" />
        <label htmlFor="explore-q" className="sr-only">
          Từ khóa tìm kiếm
        </label>
        <input id="explore-q" name="q" defaultValue={q} placeholder="Tìm bài viết, #hashtag hoặc mọi người" className="h-full flex-1 bg-transparent text-[15px] outline-none" />
        {type === "users" ? <input type="hidden" name="type" value="users" /> : null}
      </form>
      {q ? <SearchResults q={q} type={type} page={page} /> : <Discover />}
    </>
  );
}

async function SearchResults({ q, type, page }: { q: string; type: "posts" | "users"; page: number }) {
  const data = await searchPublic(q, type, page);
  const tab = (value: "posts" | "users", label: string) => (
    <Link
      href={`/explore?q=${encodeURIComponent(q)}${value === "users" ? "&type=users" : ""}`}
      aria-current={type === value ? "page" : undefined}
      className={cn("flex-1 rounded-xl py-2 text-center text-sm font-semibold", type === value ? "bg-surface text-primary shadow-sm" : "text-muted-foreground")}
    >
      {label}
    </Link>
  );
  return (
    <>
      <nav aria-label="Loại kết quả" className="mb-4 flex rounded-2xl bg-surface-secondary p-1">
        {tab("posts", "Bài viết")}
        {tab("users", "Mọi người")}
      </nav>
      {type === "users" ? (
        data.users.length ? (
          <Card as="section">
            <ul className="divide-y divide-border">
              {data.users.map((user) => (
                <li key={user.userId}>
                  <Link href={user.username ? `/@${user.username}` : "#"} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-secondary">
                    <Avatar src={user.avatarUrl} name={user.displayName} size={44} />
                    <span className="min-w-0">
                      <span className="block truncate font-bold">{user.displayName}</span>
                      <span className="block truncate text-sm text-muted-foreground">@{user.username}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        ) : (
          <Card>
            <EmptyState icon="search" title="Không tìm thấy ai" description="Thử tìm bằng tên khác hoặc @username." />
          </Card>
        )
      ) : data.posts.length ? (
        <div className="flex flex-col gap-4">
          {data.posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState icon="search" title="Không có bài viết phù hợp" description="Thử từ khóa khác hoặc tìm theo #hashtag." />
        </Card>
      )}
      <Pagination basePath="/explore" page={page} totalPages={data.totalPages} query={{ q, ...(type === "users" ? { type } : {}) }} />
    </>
  );
}

async function Discover() {
  const [trending, latest] = await Promise.all([fetchTrending(20), fetchLatestPublic(1, 10)]);
  return (
    <>
      {trending.length ? (
        <section aria-labelledby="trend-title" className="mb-5">
          <h2 id="trend-title" className="mb-2 px-1 text-lg font-bold">
            Hashtag thịnh hành
          </h2>
          <ul className="flex flex-wrap gap-2">
            {trending.map((item) => (
              <li key={item.tag}>
                <Link href={`/hashtag/${item.tag}`}>
                  <Chip>
                    #{item.tag} <span className="font-normal text-muted-foreground">{formatCount(item.count)}</span>
                  </Chip>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section aria-labelledby="latest-title">
        <h2 id="latest-title" className="mb-3 px-1 text-lg font-bold">
          Bài viết mới
        </h2>
        {latest.posts.length ? (
          <div className="flex flex-col gap-4">
            {latest.posts.map((post, index) => (
              <PostCard key={post.id} post={post} priority={index === 0} />
            ))}
          </div>
        ) : (
          <Card>
            <EmptyState icon="explore" title="Chưa có bài viết công khai" />
          </Card>
        )}
      </section>
      <ViewerState endpoint="/public/posts?page=1&limit=10" />
    </>
  );
}
