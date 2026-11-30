"use client";

import { useSyncExternalStore } from "react";
import type { PublicPost } from "@/shared/types";
import { api } from "./client-api";

/**
 * Trạng thái riêng của người xem cho từng bài (cảm xúc, số đếm, đã lưu, đã xóa…).
 * HTML công khai (ISR) giống nhau cho mọi người; sau khi tải, client ghi đè bằng dữ liệu của người xem.
 */
export type PostPatch = Partial<Pick<PublicPost, "viewerReaction" | "reactionCount" | "commentCount" | "content" | "mediaUrl" | "visibility">> & {
  saved?: boolean;
  deleted?: boolean;
};

const patches = new Map<string, PostPatch>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());

export function patchPost(id: string, patch: PostPatch) {
  patches.set(id, { ...patches.get(id), ...patch });
  emit();
}

export function patchFromPost(post: PublicPost) {
  patchPost(post.id, {
    viewerReaction: post.viewerReaction,
    reactionCount: post.reactionCount,
    commentCount: post.commentCount,
    content: post.content,
    mediaUrl: post.mediaUrl,
    visibility: post.visibility,
  });
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

const EMPTY: PostPatch = {};
export function usePostPatch(id: string): PostPatch {
  return useSyncExternalStore(
    subscribe,
    () => patches.get(id) || EMPTY,
    () => EMPTY,
  );
}

/** Danh sách id bài đã lưu (tải một lần mỗi phiên). */
let savedLoad: Promise<void> | null = null;
export function ensureSavedLoaded() {
  if (!savedLoad) {
    savedLoad = api
      .savedPosts()
      .then((posts) => posts.forEach((p) => patchPost(p.id, { saved: true })))
      .catch(() => {
        savedLoad = null;
      });
  }
  return savedLoad;
}
