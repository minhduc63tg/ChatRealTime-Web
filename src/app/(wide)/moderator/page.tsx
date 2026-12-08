import type { Metadata } from "next";
import { Suspense } from "react";
import { NOINDEX } from "@/lib/seo";
import { StaffConsole } from "@/components/staff/StaffConsole";

export const metadata: Metadata = { title: "Kiểm duyệt", robots: NOINDEX };

/** Kiểm duyệt nội dung (moderator và admin). */
export default function ModeratorPage() {
  return (
    <Suspense>
      <StaffConsole scope="moderator" />
    </Suspense>
  );
}
