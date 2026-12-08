import type { Metadata } from "next";
import { Suspense } from "react";
import { NOINDEX } from "@/lib/seo";
import { StaffConsole } from "@/components/staff/StaffConsole";

export const metadata: Metadata = { title: "Quản trị", robots: NOINDEX };

/** Bảng quản trị (chỉ admin). Proxy chặn khách; vai trò kiểm tra ở client, quyền thật ở backend. */
export default function AdminPage() {
  return (
    <Suspense>
      <StaffConsole scope="admin" />
    </Suspense>
  );
}
