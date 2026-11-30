import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/AuthForms";
import { NOINDEX } from "@/lib/seo";

export const metadata: Metadata = { title: "Quên mật khẩu", robots: NOINDEX };

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
