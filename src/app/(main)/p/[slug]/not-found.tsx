"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { PostCard } from "@/components/post/PostCard";
import { EmptyState, Button, PostSkeleton } from "@/components/ui/primitives";
import { api } from "@/lib/client-api";
import { parsePostSegment } from "@/shared/slugify";
import type { PublicPost } from "@/shared/types";

/**
 * 404 của bài viết (HTML ẩn danh có noindex). Bài riêng tư/bị ẩn vẫn xem được bởi tác giả:
 * nếu đã đăng nhập, thử tải lại bài qua BFF bằng phiên của người xem.
 */
export default function PostNotFound() {
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const [post, setPost] = useState<PublicPost | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (loading) return;
    const parsed = parsePostSegment(pathname.split("/").pop() || "");
    if (!user || !parsed) {
      setChecking(false);
      return;
    }
    api
      .publicPost(parsed.id)
      .then(setPost)
      .catch(() => setPost(null))
      .finally(() => setChecking(false));
  }, [pathname, user, loading]);

  if (checking) return <PostSkeleton />;
  if (post) {
    return (
      <>
        <p className="mb-3 rounded-2xl bg-warning-soft px-4 py-2 text-sm font-medium text-warning">
          Chỉ bạn nhìn thấy bài viết này ({post.visibility === "private" ? "chế độ riêng tư" : "đang bị ẩn"}).
        </p>
        <PostCard post={post} linkToDetail={false} />
      </>
    );
  }
  return (
    <EmptyState
      icon="alert"
      title="Không tìm thấy bài viết"
      description="Bài viết có thể đã bị xóa, chuyển sang riêng tư hoặc đường dẫn không đúng."
      action={
        <Link href="/">
          <Button>Về trang chủ</Button>
        </Link>
      }
    />
  );
}
