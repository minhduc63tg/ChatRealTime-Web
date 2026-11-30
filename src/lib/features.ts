/**
 * Tính năng đã có trên web. Bật dần theo giai đoạn trong WEB_PLAN.md để menu không dẫn tới trang chưa làm.
 * W4: messages, friends · W5: settings, ai · W6: calls · W7: admin, moderator.
 */
export const FEATURES = {
  messages: false,
  friends: false,
  settings: false,
  ai: false,
  calls: false,
  admin: false,
  moderator: false,
} as const;

/** Route → cờ tính năng (route không có trong bảng coi như đã sẵn sàng). */
const ROUTE_FEATURE: Record<string, keyof typeof FEATURES> = {
  "/messages": "messages",
  "/friends": "friends",
  "/settings": "settings",
  "/ai": "ai",
  "/admin": "admin",
  "/moderator": "moderator",
};

export const isRouteReady = (href: string) => {
  const key = ROUTE_FEATURE[href];
  return key ? FEATURES[key] : true;
};
