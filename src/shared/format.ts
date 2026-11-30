/** Đồng bộ với mobile: ChatRealTime-V2/src/utils/formatters.ts */

export const getInitials = (name: string): string => {
  if (!name) return "U";
  return name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((n) => n[0]?.toUpperCase() ?? "")
    .join("");
};

/** Thời gian tương đối ("5 phút trước"). Chỉ gọi phía client hoặc khi chấp nhận lệch giữa server/client. */
export const formatTime = (dateStr: string, now = new Date()): string => {
  try {
    const date = new Date(dateStr);
    const diffMs = Math.max(0, now.getTime() - date.getTime());
    const diffMinutes = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMinutes < 1) return "Vừa xong";
    if (diffMinutes < 60) return `${diffMinutes} phút trước`;
    if (diffHours < 24) return `${diffHours} giờ trước`;
    if (diffDays === 1) return `Hôm qua lúc ${date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`;
    if (diffDays < 7) return `${diffDays} ngày trước`;
    return formatDate(dateStr);
  } catch {
    return "";
  }
};

/** Ngày tuyệt đối, ổn định giữa server và client (dùng cho HTML render sẵn). */
export const formatDate = (dateStr: string): string => {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" });
};

export const formatClock = (dateStr: string): string => {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
};

export const formatCount = (value: number): string => {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}Tr`;
  if (value >= 1000) return `${(value / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(value);
};

export const formatBytes = (bytes: number): string => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

/** Trích ngắn cho meta description (≈155 ký tự, cắt ở ranh giới từ). */
export const excerpt = (text: string, max = 155): string => {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}…`;
};

export const REACTIONS: Array<{ type: string; emoji: string; label: string }> = [
  { type: "like", emoji: "👍", label: "Thích" },
  { type: "love", emoji: "❤️", label: "Yêu thích" },
  { type: "haha", emoji: "😆", label: "Haha" },
  { type: "wow", emoji: "😮", label: "Wow" },
  { type: "sad", emoji: "😢", label: "Buồn" },
  { type: "angry", emoji: "😡", label: "Phẫn nộ" },
];

export const reactionEmoji = (type?: string | null) => REACTIONS.find((r) => r.type === type)?.emoji || "👍";
