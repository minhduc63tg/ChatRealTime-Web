import Image from "next/image";
import { isVideoUrl } from "@/shared/mappers";

/** Ảnh/video của bài viết. Ảnh dùng next/image (lazy, kích thước responsive); ảnh đầu trang đặt priority. */
export function PostMedia({ url, alt, priority }: { url: string; alt: string; priority?: boolean }) {
  if (isVideoUrl(url)) {
    return (
      <video src={url} controls preload="metadata" playsInline className="max-h-[560px] w-full rounded-2xl bg-black">
        <track kind="captions" />
      </video>
    );
  }
  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-surface-secondary">
      <Image
        src={url}
        alt={alt}
        fill
        priority={priority}
        sizes="(max-width: 768px) 100vw, 672px"
        className="object-cover"
      />
    </div>
  );
}
