import type { Metadata } from "next";
import { NOINDEX } from "@/lib/seo";
import { SettingsView } from "@/components/settings/SettingsView";

export const metadata: Metadata = { title: "Cài đặt", robots: NOINDEX };

export default function SettingsPage() {
  return <SettingsView />;
}
