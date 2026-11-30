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

## Kiến trúc ngắn gọn

- **Trang công khai** (`/`, `/p/<id>-<slug>`, `/@username`, `/hashtag/<tag>`, `/explore`): Server Components + ISR 60s, gọi `/api/public/*` của backend ẩn danh. Metadata, JSON-LD, ảnh OG (`next/og`), `sitemap.xml` (index chia theo loại) và `robots.txt`.
- **Đăng nhập (BFF)**: `/api/backend/*` chuyển tiếp tới backend, đổi cookie httpOnly `zc_at`/`zc_rt` thành `Authorization`, tự refresh khi hết hạn, kiểm tra `Origin` với request ghi. Token không bao giờ tới JavaScript, trừ token ngắn hạn cho socket (`/api/auth/socket-token`).
- **`src/proxy.ts`**: `/` → bảng tin khi đã đăng nhập; chặn trang riêng tư khi chưa đăng nhập.
- **`src/shared/`**: kiểu dữ liệu, slug, giới hạn upload, mapper — đồng bộ với mobile/backend (ghi chú ở đầu file).
- **`src/lib/features.ts`**: bật dần các trang theo giai đoạn (tin nhắn, bạn bè, cài đặt, AI, gọi điện, quản trị).
