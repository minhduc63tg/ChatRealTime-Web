import { expect, test } from "@playwright/test";
import { bff, login, newUser, type TestUser } from "./helpers";

/**
 * W7: quản trị + kiểm duyệt trên web.
 * Backend test cần ENABLE_DEV_ADMIN_SEED=true và DEV_ADMIN_PASSWORD (mặc định AdminTest123! khi chạy e2e).
 */
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || "AdminTest123!";
const stamp = Date.now().toString(36);

test.describe.serial("Quản trị và kiểm duyệt", () => {
  let admin: TestUser;
  let mod: TestUser;
  let author: TestUser;
  let reporter: TestUser;
  let postId = "";
  let postPath = "";
  const modUsername = `mod.${stamp}`;

  test.beforeAll(async ({ browser }) => {
    admin = await login(browser, "admin", ADMIN_PASSWORD);
    author = await newUser(browser, "Tác Giả Vi Phạm");
    reporter = await newUser(browser, "Người Báo Cáo");
    const post = await bff(author.context.request, "/social/posts", "POST", { content: `Bài spam quảng cáo #w7${stamp}`, visibility: "public" });
    postId = post.body.post.id;
    postPath = `${postId}-${post.body.post.slug}`;
    const rep = await bff(reporter.context.request, "/social/reports", "POST", { targetType: "post", targetId: postId, reason: "Spam" });
    expect(rep.status).toBeLessThan(300);
  });

  test.afterAll(async () => {
    for (const u of [admin, mod, author, reporter]) await u?.context.close();
  });

  test("người thường và khách không vào được trang quản trị", async ({ browser }) => {
    await author.page.goto("/admin");
    await expect(author.page.getByText("Bạn không có quyền truy cập trang này")).toBeVisible();
    await author.page.goto("/moderator");
    await expect(author.page.getByText("Bạn không có quyền truy cập trang này")).toBeVisible();
    const guest = await browser.newContext();
    const page = await guest.newPage();
    const res = await page.goto("/admin");
    expect(page.url()).toContain("/login?next=%2Fadmin");
    expect(res?.status()).toBe(200);
    await guest.close();
    // API cũng chặn (403), không chỉ giao diện.
    expect((await bff(author.context.request, "/admin/dashboard")).status).toBe(403);
    expect((await bff(author.context.request, "/moderator/reports")).status).toBe(403);
  });

  test("admin: tổng quan + tạo kiểm duyệt viên bằng giao diện", async ({ browser }) => {
    await admin.page.goto("/admin");
    await expect(admin.page.getByRole("heading", { name: "Bảng quản trị" })).toBeVisible();
    await expect(admin.page.getByText("Báo cáo chờ xử lý")).toBeVisible();

    await admin.page.getByRole("button", { name: "Kiểm duyệt viên" }).click();
    await admin.page.getByLabel("Username (dùng để đăng nhập)").fill(modUsername);
    await admin.page.getByLabel("Tên hiển thị").fill("Mod Thử Nghiệm");
    await admin.page.getByLabel("Mật khẩu ban đầu").fill("ModPass12345!");
    await admin.page.getByRole("button", { name: "Tạo tài khoản" }).click();
    await expect(admin.page.getByText("Đã tạo kiểm duyệt viên")).toBeVisible();
    await expect(admin.page.getByText(`@${modUsername}`)).toBeVisible();

    mod = await login(browser, modUsername, "ModPass12345!");
  });

  test("kiểm duyệt viên xử lý báo cáo: ẩn bài, cảnh cáo tác giả, đóng báo cáo", async ({ browser }) => {
    const page = mod.page;
    await page.goto("/moderator?tab=reports");
    await expect(page.getByRole("heading", { name: "Kiểm duyệt nội dung" })).toBeVisible();
    // Kiểm duyệt viên không thấy các tab chỉ dành cho admin.
    await expect(page.getByRole("button", { name: "Cấu hình" })).toHaveCount(0);

    await page.getByRole("button", { name: /Spam/ }).first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText(`Bài spam quảng cáo #w7${stamp}`);
    await expect(dialog).toContainText("Tác Giả Vi Phạm");
    await expect(dialog).not.toContainText("@test.local"); // không lộ email tác giả

    await dialog.getByRole("button", { name: "Ẩn bài viết" }).click();
    await expect(page.getByText("Đã ẩn bài viết")).toBeVisible();
    await expect(dialog.getByText("Đã ẩn").first()).toBeVisible();

    // Trang công khai của bài: khách nhận 404 ngay (webhook làm mới ISR).
    const guest = await browser.newContext();
    await expect.poll(async () => (await guest.request.get(`/p/${postPath}`, { maxRedirects: 0 })).status()).toBe(404);
    await guest.close();

    // Tác giả được thông báo kèm lý do.
    await expect
      .poll(async () => ((await bff(author.context.request, "/social/notifications")).body.notifications || []).some((n: any) => n.title === "Bài viết của bạn đã bị ẩn"))
      .toBe(true);

    await dialog.getByRole("button", { name: "Cảnh cáo" }).click();
    const warn = page.getByRole("dialog", { name: /Cảnh cáo/ });
    await warn.getByLabel("Lý do (người dùng sẽ thấy)").fill("Đăng spam quảng cáo");
    await warn.getByRole("button", { name: "Xác nhận" }).click();
    await expect(page.getByText(/Đã cảnh cáo/)).toBeVisible();
    await expect(dialog.getByText("Bị cảnh cáo").first()).toBeVisible();

    await dialog.getByLabel("Ghi chú xử lý").fill("Đã ẩn bài + cảnh cáo");
    await dialog.getByRole("button", { name: "Đánh dấu đã xử lý" }).click();
    await expect(page.getByText("Đã đóng báo cáo")).toBeVisible();
    await expect(dialog.getByText("Đã xử lý").first()).toBeVisible();
  });

  test("kiểm duyệt viên không xử lý được quản trị viên (S10)", async () => {
    await mod.page.goto("/moderator?tab=users");
    await mod.page.getByLabel("Tìm người dùng").fill("admin");
    const row = mod.page.getByRole("listitem").filter({ hasText: "@admin" });
    await expect(row).toBeVisible();
    await expect(row.getByRole("button")).toHaveCount(0);
    expect((await bff(mod.context.request, `/moderator/users/${admin.id}/warn`, "PATCH", { reason: "x" })).status).toBe(403);
  });

  test("admin bỏ quyền 'người dùng' của kiểm duyệt viên → tab và API bị chặn", async () => {
    await admin.page.goto("/admin?tab=moderators");
    const row = admin.page.getByRole("listitem").filter({ hasText: `@${modUsername}` });
    await row.getByLabel("Cảnh cáo/hạn chế/tạm khóa người dùng").uncheck();
    await expect(row.getByLabel("Cảnh cáo/hạn chế/tạm khóa người dùng")).not.toBeChecked();
    // Quyền đọc từ token → đăng nhập lại để nhận quyền mới.
    const relog = await bff(mod.context.request, "/auth/login", "POST", { emailOrPhone: modUsername, password: "ModPass12345!" });
    expect(relog.status).toBeLessThan(300);
    expect((await bff(mod.context.request, `/moderator/users/${author.id}/restrict`, "PATCH", { reason: "x" })).status).toBe(403);
    await mod.page.goto("/moderator");
    await expect(mod.page.getByRole("button", { name: "Người dùng" })).toHaveCount(0);
    await expect(mod.page.getByRole("button", { name: "Báo cáo" })).toBeVisible();
  });

  test("admin: bài viết (khôi phục), nhật ký, khóa tài khoản thu hồi phiên", async ({ browser }) => {
    await admin.page.goto("/admin?tab=posts");
    await admin.page.getByLabel("Tìm bài viết").fill(`w7${stamp}`);
    const row = admin.page.getByRole("listitem").filter({ hasText: `#w7${stamp}` });
    await expect(row.getByText("Đã ẩn")).toBeVisible();
    await row.getByRole("button", { name: "Khôi phục" }).click();
    await expect(admin.page.getByText("Đã khôi phục")).toBeVisible();
    const guest = await browser.newContext();
    await expect.poll(async () => (await guest.request.get(`/p/${postPath}`, { maxRedirects: 0 })).status()).toBe(200);
    await guest.close();

    await admin.page.goto("/admin?tab=audit");
    await expect(admin.page.getByRole("cell", { name: "Kiểm duyệt bài viết" }).first()).toBeVisible();
    await expect(admin.page.getByRole("cell", { name: "Cảnh cáo người dùng" }).first()).toBeVisible();

    await admin.page.goto("/admin?tab=users");
    await admin.page.getByLabel("Tìm người dùng").fill(author.username);
    const userRow = admin.page.getByRole("listitem").filter({ hasText: `@${author.username}` });
    await userRow.getByRole("button", { name: "Khóa vĩnh viễn" }).click();
    const lock = admin.page.getByRole("dialog", { name: /Khóa vĩnh viễn/ });
    await lock.getByLabel("Lý do (người dùng sẽ thấy)").fill("Spam nhiều lần");
    await lock.getByRole("button", { name: "Xác nhận" }).click();
    await expect(userRow.getByText("Đã khóa")).toBeVisible();
    // Phiên của tác giả bị thu hồi ngay.
    await expect.poll(async () => (await bff(author.context.request, "/auth/me")).status).toBe(401);
  });

  test("admin: tắt đăng ký mới → đăng ký bị chặn; bật lại", async ({ browser }) => {
    await admin.page.goto("/admin?tab=settings");
    const sw = admin.page.getByRole("switch", { name: "Cho phép đăng ký mới" });
    await expect(sw).toHaveAttribute("aria-checked", "true");
    await sw.click();
    await expect(sw).toHaveAttribute("aria-checked", "false");
    const guest = await browser.newContext();
    const res = await bff(guest.request, "/auth/register", "POST", { emailOrPhone: `blocked_${stamp}@test.local`, password: "Password123!", fullName: "Bị chặn" });
    expect(res.status).toBe(403);
    await guest.close();
    await sw.click();
    await expect(sw).toHaveAttribute("aria-checked", "true");
  });
});
