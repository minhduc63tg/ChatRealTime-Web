import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookies, getValidAccessToken, jwtSecondsLeft, setSessionCookies } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * Access token ngắn hạn cho Socket.io (kết nối thẳng tới backend, không qua BFF).
 * Gọi lại mỗi lần socket (re)connect để luôn có token còn hạn (B11).
 */
export async function GET(req: NextRequest) {
  const { accessToken, rotated } = await getValidAccessToken(req);
  if (!accessToken) {
    const res = NextResponse.json({ message: "Chưa đăng nhập" }, { status: 401 });
    clearSessionCookies(res);
    return res;
  }
  const res = NextResponse.json({ token: accessToken, expiresIn: jwtSecondsLeft(accessToken) });
  res.headers.set("cache-control", "private, no-store");
  if (rotated) setSessionCookies(res, rotated);
  return res;
}
