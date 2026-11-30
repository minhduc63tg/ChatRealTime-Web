import "server-only";
import type { NextRequest, NextResponse } from "next/server";
import { ACCESS_COOKIE, BACKEND_URL, REFRESH_COOKIE, SESSION_HINT_COOKIE, SITE_URL } from "./config";

const secure = SITE_URL.startsWith("https://");
const REFRESH_MAX_AGE = 7 * 24 * 3600;

/** Hạn của JWT (giây kể từ bây giờ), không xác minh chữ ký — chỉ để đặt maxAge cookie. */
export function jwtSecondsLeft(token: string): number {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
    return Math.max(0, Math.floor(Number(payload.exp || 0) - Date.now() / 1000));
  } catch {
    return 0;
  }
}

export function setSessionCookies(res: NextResponse, tokens: { accessToken: string; refreshToken: string }) {
  const base = { httpOnly: true, secure, sameSite: "lax" as const, path: "/" };
  res.cookies.set(ACCESS_COOKIE, tokens.accessToken, { ...base, maxAge: Math.max(60, jwtSecondsLeft(tokens.accessToken)) });
  const refreshAge = jwtSecondsLeft(tokens.refreshToken) || REFRESH_MAX_AGE;
  res.cookies.set(REFRESH_COOKIE, tokens.refreshToken, { ...base, maxAge: refreshAge });
  res.cookies.set(SESSION_HINT_COOKIE, "1", { httpOnly: false, secure, sameSite: "lax", path: "/", maxAge: refreshAge });
}

export function clearSessionCookies(res: NextResponse) {
  for (const name of [ACCESS_COOKIE, REFRESH_COOKIE, SESSION_HINT_COOKIE]) {
    res.cookies.set(name, "", { path: "/", maxAge: 0 });
  }
}

/**
 * Chống CSRF: request thay đổi dữ liệu phải có Origin trùng web.
 * Cookie đã SameSite=Lax; đây là lớp bảo vệ thứ hai.
 */
export function isSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const allowed = new Set([new URL(SITE_URL).origin, req.nextUrl.origin]);
  return allowed.has(origin);
}

type Tokens = { accessToken: string; refreshToken: string };

/**
 * Refresh token chỉ dùng một lần (B12). Nhiều request song song cùng hết hạn → chỉ gọi refresh một lần,
 * các request khác chờ chung kết quả; giữ kết quả 30s để request đến muộn với token cũ không bị đăng xuất.
 */
const inflight = new Map<string, Promise<Tokens | null>>();
const recent = new Map<string, { tokens: Tokens; at: number }>();

export async function refreshTokens(refreshToken: string): Promise<Tokens | null> {
  const cached = recent.get(refreshToken);
  if (cached && Date.now() - cached.at < 30_000) return cached.tokens;
  const running = inflight.get(refreshToken);
  if (running) return running;

  const task = (async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
        cache: "no-store",
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data?.accessToken || !data?.refreshToken) return null;
      const tokens = { accessToken: String(data.accessToken), refreshToken: String(data.refreshToken) };
      recent.set(refreshToken, { tokens, at: Date.now() });
      for (const [key, value] of recent) if (Date.now() - value.at > 60_000) recent.delete(key);
      return tokens;
    } catch {
      return null;
    } finally {
      inflight.delete(refreshToken);
    }
  })();
  inflight.set(refreshToken, task);
  return task;
}

/** Access token còn hạn (≥ 20s) hoặc refresh để lấy mới. `rotated` ≠ null khi cần ghi cookie mới. */
export async function getValidAccessToken(req: NextRequest): Promise<{ accessToken: string | null; rotated: Tokens | null }> {
  const access = req.cookies.get(ACCESS_COOKIE)?.value;
  if (access && jwtSecondsLeft(access) > 20) return { accessToken: access, rotated: null };
  const refresh = req.cookies.get(REFRESH_COOKIE)?.value;
  if (!refresh) return { accessToken: null, rotated: null };
  const rotated = await refreshTokens(refresh);
  return { accessToken: rotated?.accessToken || null, rotated };
}
