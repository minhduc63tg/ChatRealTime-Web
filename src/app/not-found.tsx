import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/layout/Nav";
import { Button } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Không tìm thấy trang", robots: { index: false, follow: true } };

export default function NotFound() {
  return (
    <main id="main" className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <Logo />
      <p className="text-6xl font-extrabold text-accent-gradient">404</p>
      <h1 className="text-xl font-bold">Không tìm thấy trang</h1>
      <p className="max-w-sm text-muted-foreground">Trang bạn tìm có thể đã bị xóa, chuyển sang riêng tư hoặc đường dẫn không đúng.</p>
      <Link href="/">
        <Button>Về trang chủ</Button>
      </Link>
    </main>
  );
}
