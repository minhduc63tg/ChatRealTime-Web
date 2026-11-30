/** Cấu hình phía server (không import vào Client Component). */
export const BACKEND_URL = (process.env.BACKEND_URL || "http://localhost:5000").replace(/\/+$/, "");
export const SITE_URL = (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
export const SITE_NAME = "ZChat";
export const SITE_TAGLINE = "Nhắn tin, gọi video và chia sẻ khoảnh khắc";

export const ACCESS_COOKIE = "zc_at";
export const REFRESH_COOKIE = "zc_rt";
/** Cookie đọc được bằng JS, chỉ báo "đã đăng nhập" (không chứa bí mật). */
export const SESSION_HINT_COOKIE = "zc_session";
export const THEME_COOKIE = "ui_theme";

export const absoluteUrl = (path = "/") => `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
