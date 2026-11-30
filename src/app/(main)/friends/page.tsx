import type { Metadata } from "next";
import { NOINDEX } from "@/lib/seo";
import { FriendsView } from "@/components/friends/FriendsView";

export const metadata: Metadata = { title: "Bạn bè", robots: NOINDEX };

export default function FriendsPage() {
  return <FriendsView />;
}
