"use client";

import { useEffect, useState } from "react";
import { Card, EmptyState, PostSkeleton } from "@/components/ui/primitives";
import { PostCard } from "@/components/post/PostCard";
import { api } from "@/lib/client-api";
import { patchFromPost, patchPost, usePostPatch } from "@/lib/post-store";
import type { PublicPost } from "@/shared/types";

/** Ẩn bài khỏi danh sách ngay khi người xem bỏ lưu. */
function SavedItem({ post }: { post: PublicPost }) {
  const patch = usePostPatch(post.id);
  if (patch.saved === false) return null;
  return <PostCard post={post} />;
}

export function SavedView() {
  const [posts, setPosts] = useState<PublicPost[] | null>(null);
  useEffect(() => {
    api
      .savedPosts()
      .then((list) => {
        list.forEach((p) => {
          patchFromPost(p);
          patchPost(p.id, { saved: true });
        });
        setPosts(list);
      })
      .catch(() => setPosts([]));
  }, []);

  return (
    <>
      <h1 className="mb-4 px-1 text-2xl font-extrabold">Bài viết đã lưu</h1>
      <div className="flex flex-col gap-4">
        {posts === null ? (
          <PostSkeleton />
        ) : posts.length ? (
          posts.map((post) => <SavedItem key={post.id} post={post} />)
        ) : (
          <Card>
            <EmptyState icon="bookmark" title="Chưa lưu bài viết nào" description="Bấm biểu tượng dấu trang trên bài viết để xem lại sau." />
          </Card>
        )}
      </div>
    </>
  );
}
