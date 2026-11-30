import type { Metadata } from "next";
import Link from "next/link";
import { fetchLatestPublic } from "@/lib/public-api";
import { absoluteUrl, SITE_NAME, SITE_TAGLINE } from "@/lib/config";
import { jsonLd, websiteJsonLd } from "@/lib/seo";
import { Button, Card } from "@/components/ui/primitives";
import { Icon, type IconName } from "@/components/ui/Icon";
import { PostCard } from "@/components/post/PostCard";
import { ViewerState } from "@/components/post/ViewerState";

/**
 * Trang giới thiệu cho khách (tĩnh, ISR). Người đã đăng nhập được proxy rewrite sang /home (bảng tin)
 * mà URL vẫn là "/".
 */
export const revalidate = 60;

export const metadata: Metadata = {
  title: { absolute: `${SITE_NAME} – ${SITE_TAGLINE}` },
  alternates: { canonical: absoluteUrl("/") },
  openGraph: { url: absoluteUrl("/"), title: `${SITE_NAME} – ${SITE_TAGLINE}` },
};

const FEATURES: Array<{ icon: IconName; title: string; text: string }> = [
  { icon: "chat", title: "Nhắn tin thời gian thực", text: "Trò chuyện riêng hoặc nhóm, gửi ảnh, tệp, cảm xúc, ghim và thu hồi tin nhắn." },
  { icon: "video", title: "Gọi thoại & video", text: "Gọi trực tiếp trên trình duyệt hoặc ứng dụng di động, không cần cài thêm gì." },
  { icon: "images", title: "Chia sẻ khoảnh khắc", text: "Đăng bài viết, ảnh, video, gắn #hashtag và tương tác với bạn bè." },
  { icon: "sparkles", title: "Trợ lý AI", text: "Tóm tắt cuộc trò chuyện, gợi ý trả lời và dịch tin nhắn trong tích tắc." },
];

export default async function LandingPage() {
  const latest = await fetchLatestPublic(1, 6).catch(() => ({ posts: [] }));
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(websiteJsonLd())} />
      <section className="relative overflow-hidden rounded-3xl bg-accent-gradient px-6 py-10 text-white sm:px-10 sm:py-14">
        <div aria-hidden="true" className="absolute -top-20 -right-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
        <h1 className="relative max-w-lg text-3xl leading-tight font-extrabold sm:text-4xl">Kết nối, trò chuyện và chia sẻ cùng ZChat</h1>
        <p className="relative mt-3 max-w-lg text-base text-white/85">
          Mạng xã hội và ứng dụng nhắn tin cho người Việt: tin nhắn thời gian thực, gọi video, bài viết và hashtag — trên web lẫn di động.
        </p>
        <div className="relative mt-6 flex flex-wrap gap-3">
          <Link href="/register">
            <Button className="!bg-none bg-white !text-primary-strong hover:!brightness-95" size="lg">
              Tạo tài khoản miễn phí
            </Button>
          </Link>
          <Link href="/login">
            <Button variant="secondary" size="lg" className="border-white/40 bg-white/10 text-white hover:bg-white/20">
              Đăng nhập
            </Button>
          </Link>
        </div>
      </section>

      <section aria-labelledby="features-title" className="mt-6">
        <h2 id="features-title" className="sr-only">
          Tính năng
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {FEATURES.map((feature) => (
            <li key={feature.title}>
              <Card className="flex h-full gap-3 p-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                  <Icon name={feature.icon} size={22} />
                </span>
                <span>
                  <h3 className="font-bold">{feature.title}</h3>
                  <p className="mt-0.5 text-sm text-muted-foreground">{feature.text}</p>
                </span>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      {latest.posts.length ? (
        <section aria-labelledby="featured-title" className="mt-8">
          <div className="mb-3 flex items-center justify-between px-1">
            <h2 id="featured-title" className="text-lg font-bold">
              Bài viết nổi bật
            </h2>
            <Link href="/explore" className="text-sm font-semibold text-primary hover:underline">
              Xem tất cả
            </Link>
          </div>
          <div className="flex flex-col gap-4">
            {latest.posts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
          <ViewerState endpoint="/public/posts?page=1&limit=6" />
        </section>
      ) : null}
    </>
  );
}
