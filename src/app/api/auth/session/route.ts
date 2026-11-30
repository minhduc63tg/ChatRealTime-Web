import { NextRequest, NextResponse } from "next/server";
import { BACKEND_URL } from "@/lib/config";
import { isSameOrigin, setSessionCookies } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * Google OAuth: backend chuyển về /auth/social-callback#accessToken=…&refreshToken=…
 * Trang đó gửi token sang đây; BFF kiểm tra token với backend rồi đặt cookie httpOnly.
 */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ message: "Origin không hợp lệ" }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const accessToken = String(body?.accessToken || "");
  const refreshToken = String(body?.refreshToken || "");
  if (!accessToken || !refreshToken) return NextResponse.json({ message: "Thiếu token" }, { status: 400 });

  const me = await fetch(`${BACKEND_URL}/api/auth/me`, { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" }).catch(() => null);
  if (!me?.ok) return NextResponse.json({ message: "Phiên đăng nhập không hợp lệ" }, { status: 401 });
  const data = await me.json();

  const res = NextResponse.json({ user: data?.user ?? null });
  setSessionCookies(res, { accessToken, refreshToken });
  return res;
}
