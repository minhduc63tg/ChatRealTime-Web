import Link from "next/link";
import { fetchTrending } from "@/lib/public-api";
import { Card } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { formatCount } from "@/shared/format";

/** Cột phải (desktop): ô tìm kiếm + hashtag nổi bật. Render phía server, cache 5 phút. */
export async function RightRail() {
  const trending = await fetchTrending(8);
  return (
    <aside aria-label="Gợi ý" className="sticky top-0 hidden h-dvh w-80 shrink-0 flex-col gap-4 overflow-y-auto py-5 xl:flex">
      <form action="/explore" role="search" className="flex h-12 items-center gap-2 rounded-2xl bg-surface-secondary px-4 focus-within:ring-2 focus-within:ring-primary/30">
        <Icon name="search" size={18} className="text-muted-foreground" />
        <label htmlFor="rail-search" className="sr-only">
          Tìm kiếm trên ZChat
        </label>
        <input id="rail-search" name="q" placeholder="Tìm bài viết, #hashtag, mọi người" className="h-full flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
      </form>

      <Card as="section" className="p-4" aria-labelledby="trending-title">
        <h2 id="trending-title" className="mb-2 flex items-center gap-2 text-base font-bold">
          <Icon name="hashtag" size={18} className="text-primary" /> Hashtag nổi bật
        </h2>
        {trending.length ? (
          <ol className="flex flex-col">
            {trending.map((item, index) => (
              <li key={item.tag}>
                <Link href={`/hashtag/${item.tag}`} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-surface-secondary">
                  <span className="w-5 text-sm font-bold text-muted-foreground">{index + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">#{item.tag}</span>
                    <span className="block text-xs text-muted-foreground">{formatCount(item.count)} bài viết</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted-foreground">Chưa có hashtag nào.</p>
        )}
        <Link href="/explore" className="mt-2 inline-block text-sm font-semibold text-primary hover:underline">
          Xem thêm
        </Link>
      </Card>

      <footer className="px-2 text-xs leading-6 text-muted-foreground">
        <nav aria-label="Liên kết cuối trang" className="flex flex-wrap gap-x-3">
          <Link href="/explore" className="hover:underline">
            Khám phá
          </Link>
          <Link href="/login" className="hover:underline">
            Đăng nhập
          </Link>
          <Link href="/register" className="hover:underline">
            Đăng ký
          </Link>
        </nav>
        <p>© {2026} ZChat</p>
      </footer>
    </aside>
  );
}
