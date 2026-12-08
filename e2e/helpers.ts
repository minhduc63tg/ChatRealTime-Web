import { expect, type APIRequestContext, type Browser, type BrowserContext, type Page } from "@playwright/test";

const ORIGIN = () => process.env.BASE_URL || "http://localhost:3100";
const stamp = Date.now().toString(36);

/** Gọi backend qua BFF bằng cookie của context (Origin trùng web để qua kiểm tra CSRF). */
export async function bff(request: APIRequestContext, path: string, method = "GET", data?: unknown) {
  const res = await request.fetch(`/api/backend${path}`, {
    method,
    headers: { Origin: ORIGIN(), ...(data !== undefined ? { "Content-Type": "application/json" } : {}) },
    data: data !== undefined ? JSON.stringify(data) : undefined,
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status(), body };
}

export type TestUser = { context: BrowserContext; page: Page; id: number; name: string; username: string };

/** Đăng ký + xác thực OTP (cần AUTH_EXPOSE_DEBUG_CODES=true ở backend test); cookie phiên nằm trong context. */
export async function newUser(browser: Browser, name: string): Promise<TestUser> {
  const context = await browser.newContext();
  const email = `pw_${stamp}_${name.replace(/\W/g, "").toLowerCase()}@test.local`;
  const reg = await bff(context.request, "/auth/register", "POST", { emailOrPhone: email, password: "Password123!", fullName: name });
  expect(reg.status, JSON.stringify(reg.body)).toBeLessThan(300);
  expect(reg.body.verificationCode, "backend test phải bật AUTH_EXPOSE_DEBUG_CODES=true").toBeTruthy();
  const ver = await bff(context.request, "/auth/verify-registration", "POST", { emailOrPhone: email, code: reg.body.verificationCode });
  expect(ver.status).toBeLessThan(300);
  const page = await context.newPage();
  return { context, page, id: ver.body.user.id, name, username: ver.body.user.username };
}

/** Đăng nhập bằng username/email + mật khẩu (vd. tài khoản admin seed của backend test). */
export async function login(browser: Browser, identifier: string, password: string): Promise<TestUser> {
  const context = await browser.newContext();
  const res = await bff(context.request, "/auth/login", "POST", { emailOrPhone: identifier, password });
  expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
  const page = await context.newPage();
  return { context, page, id: res.body.user.id, name: res.body.user.fullName, username: res.body.user.username };
}

export async function makeFriends(a: TestUser, b: TestUser) {
  await bff(a.context.request, "/social/friends/request", "POST", { userId: b.id });
  const res = await bff(b.context.request, `/social/friends/${a.id}/accept`, "POST");
  expect(res.status).toBeLessThan(300);
}

export async function directConversation(a: TestUser, b: TestUser) {
  const res = await bff(a.context.request, "/chat/conversations/direct", "POST", { userId: b.id });
  expect(res.status).toBeLessThan(300);
  return String(res.body.conversation.id);
}
