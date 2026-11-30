"use client";

import { Button, EmptyState } from "@/components/ui/primitives";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="main" className="flex min-h-[60dvh] items-center justify-center">
      <EmptyState icon="alert" title="Đã có lỗi xảy ra" description="Không tải được nội dung. Kiểm tra kết nối hoặc thử lại sau." action={<Button onClick={reset}>Thử lại</Button>} />
    </main>
  );
}
