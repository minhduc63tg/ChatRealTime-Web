import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";

export const dynamic = "force-dynamic";

/**
 * Backend gọi khi bài viết bị sửa/xóa/ẩn (header x-revalidate-secret = REVALIDATE_SECRET)
 * để trang ISR làm mới ngay thay vì chờ hết 60s.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret || req.headers.get("x-revalidate-secret") !== secret) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
  const tags: string[] = ["feed-public", "hashtags", "sitemap"];
  if (body?.postId) tags.push(`post:${String(body.postId)}`);
  if (body?.authorId) tags.push(`user-id:${Number(body.authorId)}`);
  if (body?.username) tags.push(`user:${String(body.username).toLowerCase()}`);
  for (const tag of tags) revalidateTag(tag, { expire: 0 });
  revalidatePath("/hashtag/[tag]", "page");
  // Đổi cài đặt index/username/avatar ảnh hưởng mọi bài của tác giả → làm mới toàn bộ trang bài viết và hồ sơ.
  if (!body?.postId && (body?.authorId || body?.username)) {
    revalidatePath("/p/[slug]", "page");
    revalidatePath("/u/[username]", "page");
  }
  return NextResponse.json({ revalidated: tags });
}
