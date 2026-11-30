import type { NextConfig } from "next";

const backendUrl = process.env.BACKEND_URL || "http://localhost:5000";
const backend = new URL(backendUrl);

/**
 * Dùng mô hình cache cũ (ISR bằng `revalidate`) thay vì Cache Components: trang công khai
 * được render đủ HTML (kể cả metadata) theo chu kỳ 60s, dễ kiểm soát cho SEO.
 */
const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [
      // Thư mục bắt đầu bằng "@" là parallel route, nên URL canonical /@username được rewrite sang /u/username.
      { source: "/@:username", destination: "/u/:username" },
    ];
  },
  async redirects() {
    // Backend chuyển lỗi Google OAuth về FRONTEND_URL/auth/login?socialError=… (giữ query).
    return [{ source: "/auth/login", destination: "/login", permanent: false }];
  },
  async headers() {
    const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];
    return [
      ...["/messages/:path*", "/settings/:path*", "/admin/:path*", "/moderator/:path*", "/notifications", "/friends", "/ai", "/saved", "/home", "/menu", "/auth/:path*"].map(
        (source) => ({ source, headers: noindex }),
      ),
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=()" },
        ],
      },
    ];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "**.amazonaws.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      {
        protocol: backend.protocol.replace(":", "") as "http" | "https",
        hostname: backend.hostname,
        port: backend.port,
        pathname: "/uploads/**",
      },
    ],
    // Backend chạy local (localhost) → cần cho phép tối ưu ảnh từ IP nội bộ. Tắt khi deploy thật.
    dangerouslyAllowLocalIP: process.env.IMAGES_ALLOW_LOCAL_IP !== "false",
  },
};

export default nextConfig;
