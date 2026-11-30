"use client";

import { useEffect, useState } from "react";
import { Card, Spinner } from "@/components/ui/primitives";
import Link from "next/link";

/**
 * Backend chuyển về đây sau Google OAuth: /auth/social-callback#accessToken=…&refreshToken=…
 * Gửi token sang BFF để đặt cookie httpOnly rồi xóa fragment khỏi URL (không để token trong lịch sử).
 */
export default function SocialCallbackPage() {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const accessToken = params.get("accessToken");
    const refreshToken = params.get("refreshToken");
    window.history.replaceState(null, "", window.location.pathname);
    if (!accessToken || !refreshToken) {
      setError("Thiếu thông tin đăng nhập từ Google.");
      return;
    }
    fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ accessToken, refreshToken }),
    })
      .then((res) => {
        if (!res.ok) throw new Error();
        window.location.replace("/");
      })
      .catch(() => setError("Không thể hoàn tất đăng nhập Google."));
  }, []);

  return (
    <Card className="flex flex-col items-center gap-4 p-8 text-center">
      {error ? (
        <>
          <h1 className="text-xl font-bold">Đăng nhập thất bại</h1>
          <p className="text-sm text-muted-foreground">{error}</p>
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Thử lại
          </Link>
        </>
      ) : (
        <>
          <Spinner size={32} className="text-primary" />
          <h1 className="text-lg font-bold">Đang đăng nhập…</h1>
        </>
      )}
    </Card>
  );
}
