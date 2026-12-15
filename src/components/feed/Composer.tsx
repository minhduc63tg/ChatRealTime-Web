"use client";

import { useEffect, useRef, useState } from "react";
import { Avatar, Button, Card, IconButton } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { useAuth } from "@/components/providers/AuthProvider";
import { errorMessage, useToast } from "@/components/providers/ToastProvider";
import { api } from "@/lib/client-api";
import { patchFromPost } from "@/lib/post-store";
import { checkUploadSize, fileToBase64 } from "@/shared/upload-limits";
import type { PublicPost } from "@/shared/types";

/** Ô đăng bài: nội dung, ảnh/video (áp giới hạn upload như mobile), chế độ hiển thị. */
export function Composer({ onCreated }: { onCreated: (post: PublicPost) => void }) {
  const { user } = useAuth();
  const toast = useToast();
  const [content, setContent] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<"public" | "friends" | "private">("public");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  if (!user) return null;

  const pick = (selected: File | undefined) => {
    if (!selected) return;
    if (!/^(image|video)\//.test(selected.type)) return toast.show("Chỉ hỗ trợ ảnh hoặc video", "error");
    const sizeError = checkUploadSize(selected, "image");
    if (sizeError) return toast.show(sizeError, "error");
    setFile(selected);
  };

  const submit = async () => {
    if (!content.trim() && !file) return;
    setBusy(true);
    try {
      let mediaUrl: string | null = null;
      if (file) mediaUrl = await api.uploadPostMedia({ fileName: file.name, contentType: file.type, base64Data: await fileToBase64(file) });
      const post = await api.createPost({ content: content.trim(), mediaUrl, visibility });
      patchFromPost(post);
      onCreated(post);
      setContent("");
      setFile(null);
      toast.show("Đã đăng bài viết", "success");
    } catch (error) {
      toast.show(errorMessage(error), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card as="section" className="p-4" aria-label="Tạo bài viết">
      <div className="flex gap-3">
        <Avatar src={user.avatarUrl} name={user.fullName} size={44} />
        <div className="min-w-0 flex-1">
          <label htmlFor="composer" className="sr-only">
            Bạn đang nghĩ gì?
          </label>
          <textarea
            id="composer"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={content.split("\n").length > 2 ? 5 : 2}
            maxLength={5000}
            placeholder={`${user.fullName.split(" ").pop()} ơi, bạn đang nghĩ gì?`}
            className="w-full resize-none bg-transparent py-2 text-[16px] outline-none placeholder:text-muted-foreground"
          />
          {preview && file ? (
            <div className="relative mt-2 overflow-hidden rounded-2xl border border-border">
              {file.type.startsWith("video/") ? (
                <video src={preview} controls className="max-h-80 w-full bg-black" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="Ảnh xem trước" className="max-h-80 w-full object-cover" />
              )}
              <IconButton icon="close" label="Bỏ tệp đính kèm" className="absolute top-2 right-2 bg-black/50 text-white hover:bg-black/70" onClick={() => setFile(null)} />
            </div>
          ) : null}
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2 border-t border-border pt-3">
        <input ref={fileRef} type="file" accept="image/*,video/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
        <Button variant="ghost" size="sm" leftIcon="images" onClick={() => fileRef.current?.click()}>
          Ảnh/Video
        </Button>
        <label className="flex items-center gap-1 rounded-xl px-2 text-sm font-semibold text-muted-foreground">
          <Icon name={visibility === "public" ? "globe" : visibility === "friends" ? "friends" : "lock"} size={16} />
          <span className="sr-only">Ai có thể xem</span>
          <select value={visibility} onChange={(e) => setVisibility(e.target.value as "public" | "friends" | "private")} className="bg-transparent py-1 outline-none">
            <option value="public">Công khai</option>
            <option value="friends">Bạn bè</option>
            <option value="private">Chỉ mình tôi</option>
          </select>
        </label>
        <Button className="ml-auto" size="sm" loading={busy} disabled={!content.trim() && !file} onClick={() => void submit()}>
          Đăng
        </Button>
      </div>
    </Card>
  );
}
