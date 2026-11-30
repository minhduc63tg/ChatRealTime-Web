import "server-only";
import { BACKEND_URL } from "./config";
import { mapAuthor, mapPublicPost } from "@/shared/mappers";
import type { Paged, PublicComment, PublicPost, PublicProfile, TrendingHashtag } from "@/shared/types";

/**
 * Gọi API công khai của backend từ Server Components. Luôn ẩn danh (không gửi cookie) để
 * kết quả dùng chung được cho mọi người xem và cache ISR 60s theo tag.
 */
export class NotFoundError extends Error {}

async function getJson<T>(path: string, tags: string[], revalidate = 60): Promise<T> {
  const res = await fetch(`${BACKEND_URL}/api/public${path}`, {
    next: { revalidate, tags },
    headers: { accept: "application/json" },
  });
  if (res.status === 404) throw new NotFoundError(path);
  if (!res.ok) throw new Error(`Backend ${res.status} cho ${path}`);
  return res.json() as Promise<T>;
}

const mapComment = (raw: any): PublicComment => ({
  ...raw,
  author: mapAuthor(raw.author),
  replies: (raw.replies || []).map(mapComment),
});

export async function fetchPost(id: string): Promise<PublicPost | null> {
  try {
    const data = await getJson<{ post: any }>(`/posts/${encodeURIComponent(id)}`, [`post:${id}`]);
    return mapPublicPost(data.post);
  } catch (error) {
    if (error instanceof NotFoundError) return null;
    throw error;
  }
}

export async function fetchComments(postId: string, page = 1) {
  const data = await getJson<Paged<{ comments: any[] }>>(`/posts/${encodeURIComponent(postId)}/comments?page=${page}&limit=30`, [`post:${postId}`]);
  return { ...data, comments: data.comments.map(mapComment) };
}

export async function fetchProfile(username: string): Promise<PublicProfile | null> {
  const key = username.toLowerCase();
  try {
    const data = await getJson<{ user: any }>(`/users/${encodeURIComponent(key)}`, [`user:${key}`]);
    return { ...mapAuthor(data.user), postCount: Number(data.user.postCount || 0) };
  } catch (error) {
    if (error instanceof NotFoundError) return null;
    throw error;
  }
}

export async function fetchUserPosts(username: string, page = 1, limit = 10) {
  const key = username.toLowerCase();
  const data = await getJson<Paged<{ posts: any[] }>>(`/users/${encodeURIComponent(key)}/posts?page=${page}&limit=${limit}`, [`user:${key}`, "feed-public"]);
  return { ...data, posts: data.posts.map(mapPublicPost) };
}

export async function fetchHashtagPosts(tag: string, page = 1, limit = 10) {
  try {
    const data = await getJson<Paged<{ tag: string; posts: any[] }>>(`/hashtags/${encodeURIComponent(tag)}/posts?page=${page}&limit=${limit}`, [`hashtag:${tag}`, "feed-public"]);
    return { ...data, posts: data.posts.map(mapPublicPost) };
  } catch (error) {
    if (error instanceof NotFoundError) return null;
    throw error;
  }
}

export async function fetchTrending(limit = 10): Promise<TrendingHashtag[]> {
  try {
    const data = await getJson<{ hashtags: TrendingHashtag[] }>(`/hashtags/trending?limit=${limit}`, ["hashtags"], 300);
    return data.hashtags;
  } catch {
    return [];
  }
}

/** Bài công khai mới nhất (trang chủ khi chưa đăng nhập, Khám phá). */
export async function fetchLatestPublic(page = 1, limit = 10) {
  const data = await getJson<Paged<{ posts: any[] }>>(`/posts?page=${page}&limit=${limit}`, ["feed-public"]);
  return { ...data, posts: data.posts.map(mapPublicPost) };
}

export async function searchPublic(q: string, type: "posts" | "users", page = 1) {
  const data = await getJson<Paged<{ q: string; type: string; posts?: any[]; users?: any[] }>>(
    `/search?q=${encodeURIComponent(q)}&type=${type}&page=${page}&limit=20`,
    ["feed-public"],
  );
  return {
    ...data,
    posts: (data.posts || []).map(mapPublicPost),
    users: (data.users || []).map(mapAuthor),
  };
}

export async function fetchSitemapStats() {
  return getJson<{ posts: number; users: number; hashtags: number; pageSize: number }>(`/sitemap/stats`, ["sitemap"], 600);
}

export async function fetchSitemap<T>(type: "posts" | "users" | "hashtags", page: number) {
  return getJson<{ page: number; items: T[] }>(`/sitemap/${type}?page=${page}`, ["sitemap"], 600);
}
