# ZChat Web (Next.js)

Bản web của ZChat, dùng chung backend NestJS (`../social-media-backend`). Kế hoạch và tiến độ: `../WEB_PLAN.md`.

## Chạy local

```bash
cp .env.example .env.local   # chỉnh BACKEND_URL, REVALIDATE_SECRET (trùng với backend)
npm install
npm run dev                  # http://localhost:3000
```

Backend cần có `http://localhost:3000` trong `CORS_ORIGINS` (socket.io kết nối thẳng), `FRONTEND_URL=http://localhost:3000` (Google OAuth) và `WEB_URL` + `REVALIDATE_SECRET` (làm mới ISR).

Kiểm tra SEO như môi trường thật: `npm run build && npm start`.

## Test E2E (Playwright)

Test tạo tài khoản và dữ liệu thật, nên **chạy trên backend + DB test riêng**, không chạy vào bản dev:

1. Backend test ở cổng 5055: `DB_NAME=zalo_app_webtest`, `MONGODB_URI=mongodb://127.0.0.1:27017/zalo_app_webtest`, `AUTH_EXPOSE_DEBUG_CODES=true`, `CORS_ORIGINS=http://localhost:3100`, `PORT=5055`.
2. Web test ở cổng 3100: build với `BACKEND_URL`, `NEXT_PUBLIC_API_ORIGIN`, `NEXT_PUBLIC_SOCKET_URL` = `http://localhost:5055`, rồi `npx next start -p 3100`.
3. `npx playwright install chromium` (lần đầu), rồi `npm run test:e2e`.

`e2e/call.spec.ts` gọi WebRTC thật giữa 2–3 trình duyệt bằng camera/micro giả của Chromium.

## Kiến trúc ngắn gọn

- **Trang công khai** (`/`, `/p/<id>-<slug>`, `/@username`, `/hashtag/<tag>`, `/explore`): Server Components + ISR 60s, gọi `/api/public/*` của backend ẩn danh. Metadata, JSON-LD, ảnh OG (`next/og`), `sitemap.xml` (index chia theo loại) và `robots.txt`.
- **Đăng nhập (BFF)**: `/api/backend/*` chuyển tiếp tới backend, đổi cookie httpOnly `zc_at`/`zc_rt` thành `Authorization`, tự refresh khi hết hạn, kiểm tra `Origin` với request ghi. Token không bao giờ tới JavaScript, trừ token ngắn hạn cho socket (`/api/auth/socket-token`).
- **`src/proxy.ts`**: `/` → bảng tin khi đã đăng nhập; chặn trang riêng tư khi chưa đăng nhập.
- **`src/shared/`**: kiểu dữ liệu, slug, giới hạn upload, mapper — đồng bộ với mobile/backend (ghi chú ở đầu file).
- **Gọi điện** (`src/lib/call-engine.ts`, `src/components/call/*`): WebRTC trình duyệt, cùng giao thức signaling với app mobile; TURN qua `NEXT_PUBLIC_ICE_SERVERS`.
- **`src/lib/features.ts`**: bật dần các trang theo giai đoạn (tin nhắn, bạn bè, cài đặt, AI, gọi điện, quản trị).
