"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useState } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/primitives";

const Ctx = createContext<(reason?: string) => void>(() => undefined);

/** Hộp gợi ý đăng nhập khi khách bấm Thích/Bình luận… (không chặn việc đọc nội dung). */
export function LoginPromptProvider({ children }: { children: React.ReactNode }) {
  const [reason, setReason] = useState<string | null>(null);
  const [next, setNext] = useState("");
  // Đọc URL hiện tại lúc mở hộp thoại (sự kiện phía client), không đọc window khi render.
  const open = useCallback((why?: string) => {
    setNext(encodeURIComponent(window.location.pathname + window.location.search));
    setReason(why || "tương tác với bài viết");
  }, []);
  return (
    <Ctx.Provider value={open}>
      {children}
      <Dialog open={reason !== null} onClose={() => setReason(null)} title="Tham gia ZChat" size="sm">
        <p className="text-[15px] text-muted-foreground">Đăng nhập để {reason}, nhắn tin và kết nối với bạn bè.</p>
        <div className="mt-5 flex flex-col gap-2">
          <Link href={`/login?next=${next}`}>
            <Button fullWidth>Đăng nhập</Button>
          </Link>
          <Link href={`/register?next=${next}`}>
            <Button fullWidth variant="secondary">
              Tạo tài khoản mới
            </Button>
          </Link>
        </div>
      </Dialog>
    </Ctx.Provider>
  );
}

export const useLoginPrompt = () => useContext(Ctx);
