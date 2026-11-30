import type { Metadata } from "next";
import { NOINDEX } from "@/lib/seo";
import { NotificationsView } from "@/components/notifications/NotificationsView";

export const metadata: Metadata = { title: "Thông báo", robots: NOINDEX };

export default function NotificationsPage() {
  return <NotificationsView />;
}
