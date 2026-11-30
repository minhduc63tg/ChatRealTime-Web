/**
 * Đồng bộ với backend: social-media-backend/src/common/utils/slugify.ts.
 * Slug bài viết (`/p/<id>-<slug>`), hashtag và định dạng username.
 */

export function removeVietnameseTones(input: string): string {
  return String(input || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

export function slugify(input: string, maxWords = 8): string {
  const cleaned = removeVietnameseTones(String(input || ""))
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/[#@]/g, " ")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .trim();
  const words = cleaned.split(/[\s-]+/).filter(Boolean).slice(0, Math.max(1, maxWords));
  return words.join("-").slice(0, 80).replace(/-+$/g, "");
}

export function postPathSegment(id: string, content: string): string {
  const slug = slugify(content);
  return slug ? `${id}-${slug}` : String(id);
}

/** Tách id (24 ký tự hex của ObjectId) khỏi đoạn `<id>-<slug>`. */
export function parsePostSegment(segment: string): { id: string; slug: string } | null {
  const decoded = decodeURIComponent(String(segment || ""));
  const match = /^([a-f0-9]{24})(?:-(.*))?$/i.exec(decoded);
  if (!match) return null;
  return { id: match[1].toLowerCase(), slug: match[2] || "" };
}

export function normalizeHashtag(raw: string): string {
  const tag = removeVietnameseTones(String(raw || "").replace(/^#+/, ""))
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "");
  if (tag.length < 2 || tag.length > 50) return "";
  if (/^\d+$/.test(tag)) return "";
  return tag;
}

export const USERNAME_PATTERN = /^[a-z0-9._]{3,30}$/;

export function isValidUsernameFormat(username: string): boolean {
  const value = String(username || "");
  if (!USERNAME_PATTERN.test(value)) return false;
  return !(value.startsWith(".") || value.endsWith(".") || value.includes(".."));
}
