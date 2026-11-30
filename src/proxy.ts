import { NextResponse, type NextRequest } from "next/server";

const PRIVATE_PREFIXES = ["/home", "/messages", "/notifications", "/friends", "/saved", "/settings", "/ai", "/admin", "/moderator", "/menu"];
const GUEST_ONLY = ["/login", "/register", "/forgot-password"];

/**
 * - "/" : khách xem trang giới thiệu (tĩnh); đã đăng nhập → rewrite sang bảng tin /home (URL giữ nguyên).
 * - Trang riêng tư chưa đăng nhập → /login?next=…
 * - Đã đăng nhập mà vào /login, /register → về trang chủ.
 * Chỉ kiểm tra có cookie phiên; quyền thật do backend kiểm tra ở từng API.
 */
export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const hasSession = Boolean(req.cookies.get("zc_rt")?.value || req.cookies.get("zc_at")?.value);

  if (pathname === "/") {
    return hasSession ? NextResponse.rewrite(new URL("/home", req.url)) : NextResponse.next();
  }
  if (!hasSession && PRIVATE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    const url = new URL("/login", req.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  if (hasSession && GUEST_ONLY.includes(pathname)) {
    const next = req.nextUrl.searchParams.get("next");
    return NextResponse.redirect(new URL(next && next.startsWith("/") && !next.startsWith("//") ? next : "/", req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/home", "/messages/:path*", "/notifications", "/friends", "/saved", "/settings/:path*", "/ai", "/admin/:path*", "/moderator/:path*", "/menu", "/login", "/register", "/forgot-password"],
};
