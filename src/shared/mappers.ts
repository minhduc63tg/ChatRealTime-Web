/**
 * Chuẩn hóa dữ liệu API. Đồng bộ ý tưởng với mobile: ChatRealTime-V2/src/lib/api.ts
 * (mapAuthUser, mapFeedPost, mapConversation, mapMessage, mapNotification).
 * Bài viết từ API /social/* được map sang cùng kiểu PublicPost với API /public/*.
 */
import type {
  AppNotification,
  AuthUser,
  Conversation,
  Message,
  MessageReaction,
  PublicAuthor,
  PublicPost,
  SharedPostPreview,
} from "./types";
import { postPathSegment, slugify } from "./slugify";

const API_ORIGIN = (process.env.NEXT_PUBLIC_API_ORIGIN || process.env.BACKEND_URL || "http://localhost:5000").replace(/\/+$/, "");

/** `/uploads/x.png` → URL tuyệt đối của backend; URL đầy đủ giữ nguyên. */
export function resolveAssetUrl(value: unknown): string | null {
  const raw = String(value || "").trim();
  if (!raw) return null;
  if (/^(https?:|data:|blob:)/i.test(raw)) return raw;
  return `${API_ORIGIN}/${raw.replace(/^\/+/, "")}`;
}

export function isVideoUrl(url?: string | null) {
  return /\.(mp4|webm|mov|m4v|ogg)(\?|$)/i.test(String(url || ""));
}

export function mapAuthor(raw: any): PublicAuthor {
  return {
    userId: Number(raw?.userId || 0),
    username: raw?.username || null,
    displayName: String(raw?.displayName || "Người dùng"),
    avatarUrl: resolveAssetUrl(raw?.avatarUrl),
    isVerified: Boolean(raw?.isVerified),
    allowSearchIndexing: raw?.allowSearchIndexing !== false,
  };
}

/** Bài từ API /public/* (đã đúng dạng) — chỉ resolve URL ảnh. */
export function mapPublicPost(raw: any): PublicPost {
  return {
    ...raw,
    mediaUrl: resolveAssetUrl(raw?.mediaUrl),
    author: mapAuthor(raw?.author),
    sharedPost: raw?.sharedPost
      ? raw.sharedPost.unavailable
        ? { id: String(raw.sharedPost.id), unavailable: true }
        : { ...raw.sharedPost, mediaUrl: resolveAssetUrl(raw.sharedPost.mediaUrl), author: mapAuthor(raw.sharedPost.author) }
      : null,
  };
}

/** Bài từ API /social/* (feed, saved, tạo/sửa) → PublicPost. */
export function mapFeedPost(raw: any): PublicPost {
  const id = String(raw?.id ?? raw?._id ?? "");
  const content = String(raw?.content || "");
  const status = String(raw?.status || "published");
  const visibility = raw?.visibility === "private" ? "private" : raw?.visibility === "friends" ? "friends" : "public";
  const isPublic = status === "published" && visibility === "public";
  let sharedPost: SharedPostPreview | null = null;
  if (raw?.sharedPost) {
    const sp = raw.sharedPost;
    sharedPost = sp.unavailable
      ? { id: String(sp.id), unavailable: true }
      : {
          id: String(sp.id),
          slug: slugify(sp.content || ""),
          path: postPathSegment(String(sp.id), sp.content || ""),
          content: String(sp.content || ""),
          mediaUrl: resolveAssetUrl(sp.mediaUrl),
          hashtags: [],
          visibility: "public",
          status: "published",
          isPublic: true,
          isIndexable: false,
          reactionCount: Number(sp.reactionCount || 0),
          commentCount: Number(sp.commentCount || 0),
          createdAt: String(sp.createdAt || ""),
          updatedAt: String(sp.createdAt || ""),
          author: {
            userId: Number(sp.authorId || 0),
            username: sp.authorUsername || null,
            displayName: String(sp.authorName || "Người dùng"),
            avatarUrl: resolveAssetUrl(sp.authorAvatar),
            isVerified: false,
            allowSearchIndexing: true,
          },
        };
  }
  return {
    id,
    slug: raw?.slug ?? slugify(content),
    path: postPathSegment(id, content),
    content,
    mediaUrl: resolveAssetUrl(raw?.mediaUrl),
    hashtags: Array.isArray(raw?.hashtags) ? raw.hashtags : [],
    visibility,
    status,
    isPublic,
    isIndexable: false,
    reactionCount: Number(raw?.reactionCount || 0),
    commentCount: Number(raw?.commentCount || 0),
    viewerReaction: raw?.viewerReaction || null,
    createdAt: String(raw?.createdAt || new Date().toISOString()),
    updatedAt: String(raw?.updatedAt || raw?.createdAt || new Date().toISOString()),
    author: {
      userId: Number(raw?.authorId || 0),
      username: raw?.authorUsername || null,
      displayName: String(raw?.authorName || "Người dùng"),
      avatarUrl: resolveAssetUrl(raw?.authorAvatar),
      isVerified: false,
      allowSearchIndexing: true,
    },
    sharedPost,
  };
}

export function mapAuthUser(raw: any): AuthUser {
  return {
    id: Number(raw?.id ?? raw?.userId ?? 0),
    username: raw?.username || null,
    email: raw?.email || null,
    phone: raw?.phone || null,
    fullName: String(raw?.fullName || raw?.displayName || "Người dùng"),
    avatarUrl: resolveAssetUrl(raw?.avatarUrl),
    dateOfBirth: raw?.dateOfBirth ? String(raw.dateOfBirth).slice(0, 10) : null,
    gender: raw?.gender ?? null,
    isVerified: Boolean(raw?.isVerified),
    role: String(raw?.role || "user").toLowerCase(),
    accountStatus: raw?.accountStatus,
    allowSearchIndexing: raw?.allowSearchIndexing !== false,
    permissions: Array.isArray(raw?.permissions) ? raw.permissions : [],
  };
}

export function mapConversation(raw: any): Conversation {
  const lastMessage = raw?.lastMessage;
  const lastMessageText =
    typeof lastMessage === "string"
      ? lastMessage
      : lastMessage?.text || lastMessage?.body || lastMessage?.content || (lastMessage?.mediaUrl ? "Tin nhắn đa phương tiện" : undefined);
  return {
    id: String(raw?.id ?? raw?._id ?? ""),
    name: raw?.name || null,
    avatarUrl: resolveAssetUrl(raw?.avatarUrl),
    type: raw?.type || (raw?.isGroup ? "group" : "direct"),
    isGroup: String(raw?.type || "").toLowerCase() === "group" || Boolean(raw?.isGroup),
    lastMessage: lastMessageText,
    lastMessageAt: lastMessage?.createdAt || raw?.lastMessageAt || raw?.updatedAt,
    unreadCount: Number(raw?.unreadCount || 0),
    directPeerId: raw?.directPeerId == null ? null : Number(raw.directPeerId),
    isBlockedByMe: Boolean(raw?.isBlockedByMe),
    isBlockedMe: Boolean(raw?.isBlockedMe),
    isPinned: Boolean(raw?.isPinned ?? raw?.pinned),
    isMuted: Boolean(raw?.isMuted ?? raw?.muted),
    notificationsEnabled: Boolean(raw?.viewerSettings?.notificationsEnabled ?? raw?.notificationsEnabled ?? true),
    role: raw?.role ? String(raw.role) : undefined,
    pinnedMessageIds: Array.isArray(raw?.pinnedMessageIds) ? raw.pinnedMessageIds.map(String) : [],
    members: (raw?.members || []).map((m: any) => ({
      userId: Number(m?.userId || 0),
      fullName: String(m?.fullName || m?.displayName || m?.name || "Người dùng"),
      avatarUrl: resolveAssetUrl(m?.avatarUrl),
      role: m?.role ? String(m.role) : undefined,
      nickname: m?.nickname || null,
      lastReadAt: m?.lastReadAt ? String(m.lastReadAt) : null,
      lastReadMessageId: m?.lastReadMessageId ? String(m.lastReadMessageId) : null,
      online: Boolean(m?.online),
      lastActiveAt: m?.lastActiveAt ? String(m.lastActiveAt) : null,
    })),
  };
}

export function mapMessage(raw: any, viewerId?: number | null): Message {
  let reactions: MessageReaction[] = [];
  if (Array.isArray(raw?.reactions)) {
    const isRawList = raw.reactions.some((r: any) => r && typeof r.userId === "number");
    if (isRawList) {
      const groups: Record<string, MessageReaction> = {};
      for (const r of raw.reactions) {
        const type = String(r.reaction || r.type || "like");
        groups[type] ||= { type, count: 0, viewerReacted: false };
        groups[type].count += 1;
        if (viewerId && Number(r.userId) === Number(viewerId)) groups[type].viewerReacted = true;
      }
      reactions = Object.values(groups);
    } else {
      reactions = raw.reactions.map((r: any) => ({
        type: String(r.type || r.reaction || "like"),
        count: Number(r.count || 0),
        viewerReacted: Boolean(r.viewerReacted || (raw.viewerReaction && raw.viewerReaction === (r.type || r.reaction))),
      }));
    }
  }
  return {
    id: String(raw?.id ?? raw?._id ?? ""),
    conversationId: String(raw?.conversationId ?? ""),
    senderId: Number(raw?.senderId || 0),
    senderName: String(raw?.senderName || raw?.senderFullName || "Người dùng"),
    senderAvatar: resolveAssetUrl(raw?.senderAvatar),
    content: String(raw?.content ?? raw?.text ?? ""),
    status: String(raw?.status || "sent"),
    type: raw?.type ? String(raw.type) : "text",
    mediaUrl: resolveAssetUrl(raw?.mediaUrl) || "",
    fileName: raw?.fileName ? String(raw.fileName) : "",
    fileSize: Number(raw?.fileSize || 0),
    meta: raw?.meta || null,
    createdAt: String(raw?.createdAt || new Date().toISOString()),
    isRecalled: Boolean(raw?.isRecalled ?? raw?.isDeleted),
    isPinned: Boolean(raw?.isPinned),
    readBy: Array.isArray(raw?.readBy) ? raw.readBy.map((r: any) => ({ userId: Number(r?.userId || 0), at: r?.at })) : [],
    replyTo: raw?.replyTo
      ? {
          id: String(raw.replyTo.id || raw.replyTo._id || ""),
          senderId: Number(raw.replyTo.senderId || 0),
          senderName: String(raw.replyTo.senderName || "Người dùng"),
          content: String(raw.replyTo.content ?? raw.replyTo.text ?? ""),
          type: raw.replyTo.type,
        }
      : null,
    reactions,
  };
}

export function mapNotification(raw: any): AppNotification {
  return {
    id: String(raw?.id ?? raw?._id ?? ""),
    type: raw?.type ? String(raw.type) : undefined,
    title: String(raw?.title || "Thông báo"),
    body: raw?.body ? String(raw.body) : undefined,
    // Backend trả is_read (0/1) và created_at (snake_case).
    isRead: Boolean(raw?.isRead ?? raw?.is_read),
    meta: raw?.meta || (raw?.meta_json ? safeJson(raw.meta_json) : null),
    createdAt: String(raw?.createdAt || raw?.created_at || new Date().toISOString()),
  };
}

function safeJson(value: string) {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}
