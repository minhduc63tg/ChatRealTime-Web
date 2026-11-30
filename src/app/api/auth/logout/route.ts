import { NextRequest, NextResponse } from "next/server";
import { BACKEND_URL, REFRESH_COOKIE } from "@/lib/config";
import { clearSessionCookies, getValidAccessToken, isSameOrigin } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Đăng xuất thiết bị này: thu hồi refresh token ở backend rồi xóa cookie. */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ message: "Origin không hợp lệ" }, { status: 403 });
  const refreshToken = req.cookies.get(REFRESH_COOKIE)?.value;
  const { accessToken } = await getValidAccessToken(req);
  if (accessToken && refreshToken) {
    await fetch(`${BACKEND_URL}/api/auth/logout`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
      // Token mới (nếu vừa refresh) không cần gửi: refresh token cũ đã bị tiêu thụ.
      body: JSON.stringify({ refreshToken }),
      cache: "no-store",
    }).catch(() => undefined);
  }
  const res = NextResponse.json({ message: "Đã đăng xuất" });
  clearSessionCookies(res);
  return res;
}
