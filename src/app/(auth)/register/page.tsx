import type { Metadata } from "next";
import { Suspense } from "react";
import { RegisterForm } from "@/components/auth/AuthForms";
import { NOINDEX } from "@/lib/seo";

export const metadata: Metadata = { title: "Tạo tài khoản", robots: NOINDEX };

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}
