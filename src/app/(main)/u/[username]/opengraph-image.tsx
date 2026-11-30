import { fetchProfile } from "@/lib/public-api";
import { OG_SIZE, renderOgCard } from "@/lib/og";
import { formatCount, getInitials } from "@/shared/format";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Trang cá nhân trên ZChat";
export const revalidate = 300;

export default async function Image({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const profile = await fetchProfile(decodeURIComponent(username).replace(/^@+/, ""));
  if (!profile) return renderOgCard({ title: "ZChat", subtitle: "Nhắn tin và kết nối bạn bè" });
  return renderOgCard({
    title: profile.displayName,
    subtitle: `@${profile.username} · ${formatCount(profile.postCount)} bài viết`,
    avatarUrl: profile.avatarUrl,
    initials: getInitials(profile.displayName),
  });
}
