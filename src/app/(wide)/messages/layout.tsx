import type { Metadata } from "next";
import { NOINDEX } from "@/lib/seo";
import { MessagesShell } from "@/components/chat/MessagesShell";

export const metadata: Metadata = { title: "Tin nhắn", robots: NOINDEX };

/** Desktop: danh sách và khung chat cạnh nhau. Màn nhỏ: hai màn riêng (/messages và /messages/<id>). */
export default function MessagesLayout({ children }: { children: React.ReactNode }) {
  return <MessagesShell>{children}</MessagesShell>;
}
