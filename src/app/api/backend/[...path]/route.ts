import { NextRequest, NextResponse } from "next/server";
import { BACKEND_URL, REFRESH_COOKIE } from "@/lib/config";
import { clearSessionCookies, getValidAccessToken, isSameOrigin, refreshTokens, setSessionCookies } from "@/lib/session";

/**
 * BFF: chuyển tiếp /api/backend/<path> → BACKEND_URL/api/<path>.
 * - Cookie httpOnly → header Authorization (trình duyệt không bao giờ thấy token).
 * - Phản hồi có accessToken/refreshToken (login, verify OTP, đổi mật khẩu…) → ghi cookie, xóa token khỏi body.
 * - 401 → refresh một lần rồi thử lại.
 */
export const dynamic = "force-dynamic";

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);
/** Endpoint không được gọi qua proxy (BFF có route riêng hoặc không dành cho web). */
const BLOCKED = [/^auth\/refresh$/, /^auth\/logout$/, /^auth\/google\/(id-token\/)?exchange/];

async function forward(req: NextRequest, path: string[]) {
  const joined = path.map(encodeURIComponent).join("/");
  if (BLOCKED.some((re) => re.test(joined))) {
    return NextResponse.json({ message: "Không hỗ trợ qua proxy" }, { status: 404 });
  }
  if (MUTATING.has(req.method) && !isSameOrigin(req)) {
    return NextResponse.json({ message: "Origin không hợp lệ" }, { status: 403 });
  }

  const body = MUTATING.has(req.method) ? await req.arrayBuffer() : undefined;
  const target = `${BACKEND_URL}/api/${joined}${req.nextUrl.search}`;

  const send = (token: string | null) => {
    const headers = new Headers();
    const contentType = req.headers.get("content-type");
    if (contentType) headers.set("content-type", contentType);
    headers.set("accept", "application/json");
    const forwardedFor = req.headers.get("x-forwarded-for");
    if (forwardedFor) headers.set("x-forwarded-for", forwardedFor);
    if (token) headers.set("authorization", `Bearer ${token}`);
    return fetch(target, { method: req.method, headers, body: body && body.byteLength ? body : undefined, cache: "no-store", redirect: "manual" });
  };

  const { accessToken, rotated: initialRotated } = await getValidAccessToken(req);
  let rotated = initialRotated;
  let upstream: Response;
  let refreshFailed = !accessToken && Boolean(req.cookies.get(REFRESH_COOKIE));
  try {
    upstream = await send(accessToken);
    if (upstream.status === 401 && accessToken && !rotated) {
      // Token bị thu hồi phía server trước khi hết hạn → thử refresh một lần.
      const refresh = req.cookies.get(REFRESH_COOKIE)?.value;
      rotated = refresh ? await refreshTokens(refresh) : null;
      if (rotated) upstream = await send(rotated.accessToken);
      else refreshFailed = true;
    }
  } catch {
    return NextResponse.json({ message: "Không kết nối được máy chủ. Vui lòng thử lại." }, { status: 502 });
  }

  const contentType = upstream.headers.get("content-type") || "";
  let response: NextResponse;
  let issued: { accessToken: string; refreshToken: string } | null = null;

  if (contentType.includes("application/json")) {
    const data = await upstream.json().catch(() => ({}));
    if (data && typeof data === "object" && typeof data.accessToken === "string" && typeof data.refreshToken === "string") {
      issued = { accessToken: data.accessToken, refreshToken: data.refreshToken };
      delete data.accessToken;
      delete data.refreshToken;
    }
    response = NextResponse.json(data, { status: upstream.status });
  } else {
    response = new NextResponse(upstream.body, { status: upstream.status, headers: { "content-type": contentType || "application/octet-stream" } });
  }
  response.headers.set("cache-control", "private, no-store");

  if (issued) setSessionCookies(response, issued);
  else if (rotated) setSessionCookies(response, rotated);
  // Refresh thất bại (phiên hết hạn/bị thu hồi) → xóa cookie. Không xóa với 401 nghiệp vụ (vd. sai mật khẩu hiện tại).
  else if (refreshFailed) clearSessionCookies(response);
  return response;
}

type Ctx = { params: Promise<{ path: string[] }> };
const handler = async (req: NextRequest, ctx: Ctx) => forward(req, (await ctx.params).path);

export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };
