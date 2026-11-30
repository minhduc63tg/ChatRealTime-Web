import type { Metadata } from "next";
import { NOINDEX } from "@/lib/seo";
import { SavedView } from "@/components/feed/SavedView";

export const metadata: Metadata = { title: "Bài viết đã lưu", robots: NOINDEX };

export default function SavedPage() {
  return <SavedView />;
}
