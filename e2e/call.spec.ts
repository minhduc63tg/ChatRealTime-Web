import { expect, test, type Page } from "@playwright/test";
import { bff, directConversation, makeFriends, newUser, type TestUser } from "./helpers";

/**
 * W6: gọi thoại/video WebRTC thật giữa 2 trình duyệt (camera/micro giả của Chromium).
 * Kiểm tra: đổ chuông, trả lời, kết nối media 2 chiều, tắt micro/camera, kết thúc; từ chối; gọi người offline.
 */

/** Số track media "live" mà trang đang nhận từ người kia (qua các <video>/<audio> không phải của mình). */
async function remoteLiveTracks(page: Page, kind: "audio" | "video") {
  return page.evaluate((k) => {
    const els = Array.from(document.querySelectorAll<HTMLMediaElement>("video, audio")).filter((el) => !el.muted);
    return els.reduce((sum, el) => {
      const stream = el.srcObject as MediaStream | null;
      return sum + (stream ? stream.getTracks().filter((t) => t.kind === k && t.readyState === "live").length : 0);
    }, 0);
  }, kind);
}

/** Video của người kia có khung hình thật (đã giải mã, kích thước > 0). */
async function remoteVideoPlaying(page: Page) {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLVideoElement>("video"))
      .filter((v) => !v.muted)
      .some((v) => v.videoWidth > 0 && v.readyState >= 2),
  );
}

async function openConversation(user: TestUser, conversationId: string) {
  await user.page.goto(`/messages/${conversationId}`);
  await expect(user.page.getByRole("button", { name: "Thông tin cuộc trò chuyện" })).toBeEnabled();
}

/** Người gọi đang ở hội thoại, người nghe đã kết nối socket (người gọi thấy "Đang hoạt động"). */
async function readyToCall(caller: TestUser, conversationId: string, callee: TestUser, calleePath: string) {
  await callee.page.goto(calleePath);
  await openConversation(caller, conversationId);
  await expect(caller.page.getByText("Đang hoạt động", { exact: true }).first()).toBeVisible();
}

test.describe("Gọi điện WebRTC", () => {
  let a: TestUser;
  let b: TestUser;
  let conversationId: string;

  test.beforeAll(async ({ browser }) => {
    a = await newUser(browser, "Gọi An");
    b = await newUser(browser, "Nghe Bình");
    await makeFriends(a, b);
    conversationId = await directConversation(a, b);
  });

  test.afterAll(async () => {
    await a?.context.close();
    await b?.context.close();
  });

  test("gọi video: đổ chuông → trả lời → media 2 chiều → kết thúc", async () => {
    // Người nghe ở trang khác (bảng tin) vẫn nhận cuộc gọi: CallLayer là toàn cục.
    await readyToCall(a, conversationId, b, "/");

    await a.page.getByRole("button", { name: "Gọi video" }).click();
    await expect(a.page.getByText("Đang gọi…").first()).toBeVisible();

    const ring = b.page.getByRole("alertdialog");
    await expect(ring).toBeVisible();
    await expect(ring).toContainText("Gọi An");
    await expect(ring).toContainText("Cuộc gọi video đến");
    await ring.getByRole("button", { name: "Trả lời" }).click();

    // Đồng hồ cuộc gọi chạy ở cả hai phía = đã kết nối.
    await expect(a.page.getByText(/^\d\d:\d\d/)).toBeVisible();
    await expect(b.page.getByText(/^\d\d:\d\d/)).toBeVisible();

    // Media đi được hai chiều: mỗi bên nhận track âm thanh + video live, và video có khung hình.
    for (const user of [a, b]) {
      await expect.poll(() => remoteLiveTracks(user.page, "audio")).toBeGreaterThan(0);
      await expect.poll(() => remoteLiveTracks(user.page, "video")).toBeGreaterThan(0);
      await expect.poll(() => remoteVideoPlaying(user.page)).toBe(true);
    }

    // Tắt micro → bên kia thấy biểu tượng micro tắt.
    await a.page.getByRole("button", { name: "Tắt micro" }).click();
    await expect(a.page.getByRole("button", { name: "Bật micro" })).toBeVisible();
    await expect(b.page.getByRole("img", { name: "Đã tắt micro" })).toBeVisible();

    // Tắt camera → nút đổi trạng thái.
    await b.page.getByRole("button", { name: "Tắt camera" }).click();
    await expect(b.page.getByRole("button", { name: "Bật camera" })).toBeVisible();

    // A kết thúc → B tự đóng màn gọi.
    await a.page.getByRole("button", { name: "Kết thúc" }).click();
    await expect(a.page.getByRole("dialog", { name: /Cuộc gọi với/ })).toHaveCount(0);
    await expect(b.page.getByRole("dialog", { name: /Cuộc gọi với/ })).toHaveCount(0);
    await expect(b.page.getByText("Cuộc gọi đã kết thúc.")).toBeVisible();

    // Camera/micro được giải phóng sau khi kết thúc.
    for (const user of [a, b]) {
      expect(await remoteLiveTracks(user.page, "audio")).toBe(0);
    }
  });

  test("gọi thoại bị từ chối", async () => {
    await readyToCall(a, conversationId, b, "/notifications");
    await a.page.getByRole("button", { name: "Gọi thoại" }).click();
    const ring = b.page.getByRole("alertdialog");
    await expect(ring).toContainText("Cuộc gọi thoại đến");
    await ring.getByRole("button", { name: "Từ chối" }).click();
    await expect(a.page.getByText("Người nhận đã từ chối cuộc gọi.")).toBeVisible();
    await expect(a.page.getByRole("dialog", { name: /Cuộc gọi với/ })).toHaveCount(0);
  });

  test("người gọi hủy trước khi bên kia nghe máy → bên kia hết đổ chuông", async () => {
    await readyToCall(a, conversationId, b, "/notifications");
    await a.page.getByRole("button", { name: "Gọi thoại" }).click();
    await expect(b.page.getByRole("alertdialog")).toBeVisible();
    await a.page.getByRole("button", { name: "Hủy cuộc gọi" }).click();
    await expect(b.page.getByRole("alertdialog")).toHaveCount(0);
    await expect(b.page.getByText("Cuộc gọi nhỡ.")).toBeVisible();
  });

  test("gọi người đang offline → báo ngay, không mở màn gọi", async () => {
    await b.page.close(); // B rời đi → socket ngắt
    await openConversation(a, conversationId);
    await a.page.waitForTimeout(1500); // chờ server ghi nhận B đã ngắt socket
    await a.page.getByRole("button", { name: "Gọi video" }).click();
    await expect(a.page.getByText(/hiện không trực tuyến/)).toBeVisible();
    await expect(a.page.getByRole("dialog", { name: /Cuộc gọi với/ })).toHaveCount(0);
    b.page = await b.context.newPage();
  });

  test("gọi thoại rồi bật camera giữa chừng → bên kia nhận được video (renegotiate)", async () => {
    await readyToCall(a, conversationId, b, "/");
    await a.page.getByRole("button", { name: "Gọi thoại" }).click();
    await b.page.getByRole("alertdialog").getByRole("button", { name: "Trả lời" }).click();
    await expect(a.page.getByText(/^\d\d:\d\d/)).toBeVisible();
    await expect.poll(() => remoteLiveTracks(b.page, "audio")).toBeGreaterThan(0);
    expect(await remoteLiveTracks(b.page, "video")).toBe(0);

    await a.page.getByRole("button", { name: "Bật camera" }).click();
    await expect(a.page.getByRole("button", { name: "Tắt camera" })).toBeVisible();
    await expect.poll(async () => b.page.evaluate(() => Array.from(document.querySelectorAll<HTMLMediaElement>("video, audio")).some((el) => (el.srcObject as MediaStream | null)?.getVideoTracks().some((t) => t.readyState === "live")))).toBe(true);

    await b.page.getByRole("button", { name: "Kết thúc" }).click();
    await expect(a.page.getByRole("dialog", { name: /Cuộc gọi với/ })).toHaveCount(0);
  });
});

test.describe("Gọi nhóm", () => {
  test("3 người: mọi người nhận media của 2 người còn lại (mesh)", async ({ browser }) => {
    const a = await newUser(browser, "Nhóm An");
    const b = await newUser(browser, "Nhóm Bảo");
    const c = await newUser(browser, "Nhóm Chi");
    await makeFriends(a, b);
    await makeFriends(a, c);
    const group = await bff(a.context.request, "/chat/conversations/group", "POST", { name: "Nhóm gọi thử", memberIds: [b.id, c.id] });
    expect(group.status).toBeLessThan(300);
    const groupId = String(group.body.conversation.id);

    await b.page.goto("/");
    await c.page.goto("/notifications");
    await openConversation(a, groupId);
    await a.page.waitForTimeout(1500); // chờ socket của B, C kết nối
    await a.page.getByRole("button", { name: "Gọi video" }).click();

    for (const user of [b, c]) {
      const ring = user.page.getByRole("alertdialog");
      await expect(ring).toContainText("Nhóm gọi thử");
      await ring.getByRole("button", { name: "Trả lời" }).click();
    }
    // Mỗi người có 2 luồng từ xa (A–B, A–C và B–C tự nối theo quy ước id nhỏ gọi trước).
    for (const user of [a, b, c]) {
      await expect.poll(() => remoteLiveTracks(user.page, "video"), { timeout: 25_000 }).toBe(2);
    }
    await expect(a.page.getByText(/3 người/)).toBeVisible();

    // B rời → A và C còn lại 1 luồng từ xa, cuộc gọi vẫn tiếp tục.
    await b.page.getByRole("button", { name: "Kết thúc" }).click();
    for (const user of [a, c]) {
      await expect.poll(() => remoteLiveTracks(user.page, "video")).toBe(1);
      await expect(user.page.getByRole("dialog", { name: /Cuộc gọi với/ })).toBeVisible();
    }
    await a.page.getByRole("button", { name: "Kết thúc" }).click();
    await c.page.getByRole("button", { name: "Kết thúc" }).click();
    for (const u of [a, b, c]) await u.context.close();
  });
});
