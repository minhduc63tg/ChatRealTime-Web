"use client";

import { useEffect } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { request } from "@/lib/client-api";
import { patchFromPost } from "@/lib/post-store";
import { mapPublicPost } from "@/shared/mappers";

/**
 * Trang ISR render ẩn danh. Khi người xem đã đăng nhập, tải lại đúng endpoint công khai đó qua BFF
 * (có token) để lấy cảm xúc của chính họ rồi ghi đè lên thẻ bài viết.
 */
export function ViewerState({ endpoint }: { endpoint: string }) {
  const { user } = useAuth();
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    request(endpoint, { signal: controller.signal })
      .then((data: any) => {
        const posts = data?.post ? [data.post] : data?.posts || [];
        posts.forEach((raw: any) => patchFromPost(mapPublicPost(raw)));
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [user, endpoint]);
  return null;
}
