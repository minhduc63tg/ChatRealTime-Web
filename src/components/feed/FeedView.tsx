"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useSocketEvent } from "@/components/providers/SocketProvider";
import { Button, Card, EmptyState, PostSkeleton } from "@/components/ui/primitives";
import { PostCard } from "@/components/post/PostCard";
import { Composer } from "./Composer";
import { api } from "@/lib/client-api";
import { patchFromPost, patchPost } from "@/lib/post-store";
import { mapFeedPost } from "@/shared/mappers";
import type { PublicPost } from "@/shared/types";

export function FeedView() {
  const { user, loading: authLoading } = useAuth();
  const [posts, setPosts] = useState<PublicPost[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fresh, setFresh] = useState<PublicPost[]>([]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const list = await api.feed(40);
      list.forEach(patchFromPost);
      setPosts(list);
      setFresh([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không tải được bảng tin");
    }
  }, []);

  useEffect(() => {
    if (!authLoading) void load();
  }, [authLoading, load]);

  useEffect(() => {
    const onCreated = (e: Event) => {
      const post = (e as CustomEvent<PublicPost>).detail;
      setPosts((prev) => (prev ? [post, ...prev.filter((p) => p.id !== post.id)] : [post]));
    };
    window.addEventListener("zc:post-created", onCreated);
    return () => window.removeEventListener("zc:post-created", onCreated);
  }, []);

  // Bài mới của người khác → hiện nút "Có bài viết mới" thay vì chèn làm nhảy trang.
  useSocketEvent("post:created", (payload) => {
    const post = mapFeedPost(payload?.post || payload);
    if (!post.id || post.author.userId === user?.id) return;
    setFresh((prev) => (prev.some((p) => p.id === post.id) ? prev : [post, ...prev]));
  });
  useSocketEvent("post:deleted", (payload) => payload?.postId && patchPost(String(payload.postId), { deleted: true }));
  useSocketEvent("post:reactionUpdated", (payload) => {
    if (payload?.postId && payload?.actorId !== user?.id) patchPost(String(payload.postId), { reactionCount: Number(payload.reactionCount || 0) });
  });

  return (
    <>
      <h1 className="sr-only">Bảng tin</h1>
      {user ? <Composer onCreated={(post) => setPosts((prev) => [post, ...(prev || [])])} /> : null}
      {fresh.length ? (
        <div className="sticky top-16 z-20 mt-3 flex justify-center md:top-3">
          <Button
            size="sm"
            leftIcon="refresh"
            onClick={() => {
              setPosts((prev) => [...fresh, ...(prev || []).filter((p) => !fresh.some((f) => f.id === p.id))]);
              setFresh([]);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            {fresh.length} bài viết mới
          </Button>
        </div>
      ) : null}
      <div className="mt-4 flex flex-col gap-4">
        {error ? (
          <Card>
            <EmptyState icon="alert" title="Không tải được bảng tin" description={error} action={<Button onClick={() => void load()}>Thử lại</Button>} />
          </Card>
        ) : posts === null ? (
          <>
            <PostSkeleton />
            <PostSkeleton />
          </>
        ) : posts.length ? (
          posts.map((post, index) => <PostCard key={post.id} post={post} priority={index === 0} />)
        ) : (
          <Card>
            <EmptyState icon="feed" title="Bảng tin còn trống" description="Kết bạn hoặc đăng bài đầu tiên để bắt đầu." />
          </Card>
        )}
      </div>
    </>
  );
}
