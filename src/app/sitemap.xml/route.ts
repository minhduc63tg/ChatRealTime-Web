import { fetchSitemapStats } from "@/lib/public-api";
import { SITE_URL } from "@/lib/config";
import { sitemapIndexXml, xmlResponse } from "@/lib/sitemap-xml";

/** Sitemap index: chia theo loại (trang tĩnh, bài viết, hồ sơ, hashtag), mỗi file ≤ 50.000 URL. */
export const revalidate = 600;

export async function GET() {
  const stats = await fetchSitemapStats().catch(() => ({ posts: 0, users: 0, hashtags: 0, pageSize: 50000 }));
  const pages = (count: number) => Math.max(1, Math.ceil(count / stats.pageSize));
  const entries = [{ loc: `${SITE_URL}/sitemaps/static.xml` }];
  for (const [type, count] of [
    ["posts", stats.posts],
    ["users", stats.users],
    ["hashtags", stats.hashtags],
  ] as const) {
    if (!count) continue;
    for (let page = 1; page <= pages(count); page++) entries.push({ loc: `${SITE_URL}/sitemaps/${type}-${page}.xml` });
  }
  return xmlResponse(sitemapIndexXml(entries));
}
