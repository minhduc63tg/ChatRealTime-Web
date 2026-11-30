import type { Metadata } from "next";
import { NOINDEX } from "@/lib/seo";
import { FeedView } from "@/components/feed/FeedView";

export const metadata: Metadata = { title: "Bảng tin", robots: NOINDEX };

/** Bảng tin cá nhân (cần đăng nhập). Proxy rewrite "/" → "/home" khi có phiên. */
export default function HomeFeedPage() {
  return <FeedView />;
}
