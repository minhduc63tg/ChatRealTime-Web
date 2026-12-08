import { defineConfig, devices } from "@playwright/test";

/**
 * E2E TẠO TÀI KHOẢN và dữ liệu thật → luôn chạy trên web + backend + DB TEST riêng, không chạy vào bản dev.
 * - Web test: `next start -p 3100` (BACKEND_URL trỏ backend test). BASE_URL mặc định http://localhost:3100,
 *   cố ý khác cổng 3000 của `npm run dev` để không ghi nhầm vào DB dev.
 * - Backend test: DB_NAME/MONGODB_URI riêng, AUTH_EXPOSE_DEBUG_CODES=true, CORS_ORIGINS có http://localhost:3100.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.BASE_URL || "http://localhost:3100",
    locale: "vi-VN",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        // Camera/micro giả + tự cấp quyền → test được gọi WebRTC thật giữa 2 trình duyệt.
        permissions: ["camera", "microphone"],
        launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"] },
      },
    },
  ],
});
