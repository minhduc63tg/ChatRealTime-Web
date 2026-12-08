import type { Metadata } from "next";
import { NOINDEX } from "@/lib/seo";
import { AiChatView } from "@/components/ai/AiChatView";

export const metadata: Metadata = { title: "Trợ lý AI", robots: NOINDEX };

export default function AiPage() {
  return <AiChatView />;
}
