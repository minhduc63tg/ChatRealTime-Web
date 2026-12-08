"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { SegmentedControl } from "@/components/ui/Dialog";
import { Avatar, Button, Card, EmptyState, Input, Skeleton, Spinner } from "@/components/ui/primitives";
import { RelativeTime } from "@/components/ui/RelativeTime";
import { errorMessage, useToast } from "@/components/providers/ToastProvider";
import { api } from "@/lib/client-api";
import { formatCount } from "@/shared/format";
import type { PublicPost } from "@/shared/types";
import { POST_STATUS, StatusPill } from "./labels";

/** Bài viết toàn hệ thống (admin): tìm theo nội dung/tác giả, lọc trạng thái, ẩn/gỡ/khôi phục. */
export function PostsPanel() {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [posts, setPosts] = useState<PublicPost[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setPosts(await api.adminPosts(q.trim(), status));
    } catch (e) {
      toast.show(errorMessage(e), "error");
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }, [q, status, toast]);

  useEffect(() => {
    const t = setTimeout(() => void load(), q ? 350 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  const moderate = async (post: PublicPost, next: "published" | "hidden" | "deleted") => {
    if (next === "deleted" && !window.confirm("Gỡ bài viết này? Tác giả sẽ nhận thông báo.")) return;
    setBusy(post.id + next);
    try {
      await api.moderatePost(post.id, next);
      toast.show(next === "published" ? "Đã khôi phục" : next === "hidden" ? "Đã ẩn" : "Đã gỡ", "success");
      await load();
    } catch (e) {
      toast.show(errorMessage(e), "error");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 md:flex-row">
        <div className="flex-1">
          <Input name="postSearch" aria-label="Tìm bài viết" leftIcon="search" placeholder="Nội dung hoặc tên tác giả" value={q} onChange={(e) => setQ(e.target.value)} right={loading ? <Spinner size={16} /> : null} />
        </div>
        <div className="md:w-96">
          <SegmentedControl
            label="Lọc trạng thái"
            value={status}
            onChange={setStatus}
            options={[
              { value: "all", label: "Tất cả" },
              { value: "published", label: "Hiển thị" },
              { value: "hidden", label: "Đã ẩn" },
              { value: "deleted", label: "Đã gỡ" },
            ]}
          />
        </div>
      </div>
      <Card as="section">
        {posts === null ? (
          <div className="flex flex-col gap-3 p-4">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        ) : posts.length ? (
          <ul className="divide-y divide-border">
            {posts.map((p) => (
              <li key={p.id} className="flex flex-col gap-3 px-4 py-3 md:flex-row md:items-start">
                <Avatar src={p.author.avatarUrl} name={p.author.displayName} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm">
                    <strong>{p.author.displayName}</strong>
                    <span className="text-muted-foreground">
                      <RelativeTime date={p.createdAt} />
                    </span>
                    <StatusPill map={POST_STATUS} value={p.status} />
                    {p.visibility === "private" ? <span className="text-xs text-muted-foreground">Riêng tư</span> : null}
                  </p>
                  <p className="mt-1 line-clamp-3 text-sm whitespace-pre-wrap">{p.content || (p.mediaUrl ? "(ảnh/video)" : "(trống)")}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatCount(p.reactionCount)} cảm xúc · {formatCount(p.commentCount)} bình luận ·{" "}
                    <Link href={`/p/${p.path}`} target="_blank" className="font-semibold text-primary hover:underline">
                      Mở
                    </Link>
                  </p>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  {p.status !== "hidden" ? (
                    <Button size="sm" variant="secondary" loading={busy === p.id + "hidden"} onClick={() => void moderate(p, "hidden")}>
                      Ẩn
                    </Button>
                  ) : null}
                  {p.status !== "published" ? (
                    <Button size="sm" variant="soft" loading={busy === p.id + "published"} onClick={() => void moderate(p, "published")}>
                      Khôi phục
                    </Button>
                  ) : null}
                  {p.status !== "deleted" ? (
                    <Button size="sm" variant="danger" loading={busy === p.id + "deleted"} onClick={() => void moderate(p, "deleted")}>
                      Gỡ
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon="document" title="Không có bài viết phù hợp" />
        )}
      </Card>
    </div>
  );
}
