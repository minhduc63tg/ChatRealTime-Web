import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/AuthForms";
import { absoluteUrl, SITE_NAME } from "@/lib/config";

export const metadata: Metadata = {
  title: "Đăng nhập",
  description: `Đăng nhập ${SITE_NAME} để nhắn tin, gọi video và xem bảng tin của bạn bè.`,
  alternates: { canonical: absoluteUrl("/login") },
};

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
