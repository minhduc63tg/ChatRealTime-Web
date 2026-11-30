import { fetchSitemap } from "@/lib/public-api";
import { SITE_URL } from "@/lib/config";
import { urlsetXml, xmlResponse } from "@/lib/sitemap-xml";

export const revalidate = 600;

type Ctx = { params: Promise<{ name: string }> };

/** /sitemaps/static.xml, /sitemaps/posts-1.xml, /sitemaps/users-1.xml, /sitemaps/hashtags-1.xml */
export async function GET(_req: Request, ctx: Ctx) {
  const { name } = await ctx.params;
  if (name === "static.xml") {
    return xmlResponse(
      urlsetXml([
        { loc: `${SITE_URL}/`, changefreq: "daily", priority: 1 },
        { loc: `${SITE_URL}/explore`, changefreq: "hourly", priority: 0.8 },
        { loc: `${SITE_URL}/login`, changefreq: "yearly", priority: 0.3 },
      ]),
    );
  }
  const match = /^(posts|users|hashtags)-(\d+)\.xml$/.exec(name);
  if (!match) return new Response("Not found", { status: 404 });
  const type = match[1] as "posts" | "users" | "hashtags";
  const page = Number(match[2]);

  if (type === "posts") {
    const { items } = await fetchSitemap<{ path: string; updatedAt: string }>("posts", page);
    return xmlResponse(urlsetXml(items.map((i) => ({ loc: `${SITE_URL}/p/${i.path}`, lastmod: i.updatedAt }))));
  }
  if (type === "users") {
    const { items } = await fetchSitemap<{ username: string; updatedAt: string | null }>("users", page);
    return xmlResponse(urlsetXml(items.map((i) => ({ loc: `${SITE_URL}/@${i.username}`, lastmod: i.updatedAt }))));
  }
  const { items } = await fetchSitemap<{ tag: string; updatedAt: string }>("hashtags", page);
  return xmlResponse(urlsetXml(items.map((i) => ({ loc: `${SITE_URL}/hashtag/${i.tag}`, lastmod: i.updatedAt }))));
}
