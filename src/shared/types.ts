/**
 * Kiểu dữ liệu dùng chung. Phần chat/thông báo đồng bộ với mobile (ChatRealTime-V2/src/types/*);
 * phần Public* khớp API công khai của backend (src/module/public/public.service.ts).
 */

export type PublicAuthor = {
  userId: number;
  username: string | null;
  displayName: string;
  avatarUrl: string | null;
  isVerified: boolean;
  allowSearchIndexing: boolean;
};

export type SharedPostPreview =
  | ({ unavailable?: false } & Omit<PublicPost, "sharedPost" | "viewerReaction">)
  | { id: string; unavailable: true };

export type PublicPost = {
  id: string;
  slug: string;
  path: string;
  content: string;
  mediaUrl: string | null;
  hashtags: string[];
  visibility: "public" | "private" | string;
  status: string;
  isPublic: boolean;
  isIndexable: boolean;
  reactionCount: number;
  commentCount: number;
  viewerReaction: string | null;
  createdAt: string;
  updatedAt: string;
  author: PublicAuthor;
  sharedPost: SharedPostPreview | null;
};

export type PublicComment = {
  id: string;
  parentCommentId: string | null;
  content: string;
  imageUrl: string | null;
  reactionCount: number;
  viewerReaction: string | null;
  createdAt: string;
  author: PublicAuthor;
  replies: PublicComment[];
};

export type Paged<T> = {
  page: number | null;
  limit: number;
  total: number;
  totalPages: number;
  hasMore?: boolean;
  nextCursor?: string | null;
} & T;

export type PublicProfile = PublicAuthor & { postCount: number };

export type TrendingHashtag = { tag: string; count: number; lastPostAt: string };

export type AuthUser = {
  id: number;
  username?: string | null;
  email?: string | null;
  phone?: string | null;
  fullName: string;
  avatarUrl?: string | null;
  dateOfBirth?: string | null;
  gender?: string | number | null;
  isVerified?: boolean;
  role?: string;
  accountStatus?: string;
  allowSearchIndexing?: boolean;
  permissions?: string[];
};

export type Relationship = {
  status: "self" | "none" | "pending_sent" | "pending_received" | "friends";
  friendshipId: number | null;
  requestedByMe: boolean;
  isBlockedByMe: boolean;
  isBlockedMe: boolean;
};

export type ConversationMember = {
  userId: number;
  fullName: string;
  avatarUrl?: string | null;
  role?: string;
  nickname?: string | null;
  lastReadAt?: string | null;
  lastReadMessageId?: string | null;
  online?: boolean;
  lastActiveAt?: string | null;
};

export type Conversation = {
  id: string;
  name: string | null;
  avatarUrl?: string | null;
  isGroup: boolean;
  type?: string;
  lastMessage?: string;
  lastMessageAt?: string;
  unreadCount?: number;
  directPeerId?: number | null;
  isBlockedByMe?: boolean;
  isBlockedMe?: boolean;
  isPinned?: boolean;
  isMuted?: boolean;
  notificationsEnabled?: boolean;
  /** Vai trò của người xem trong nhóm: leader | deputy | member. */
  role?: string;
  pinnedMessageIds: string[];
  members: ConversationMember[];
};

export type MessageReaction = { type: string; count: number; viewerReacted: boolean };

export type Message = {
  id: string;
  conversationId: string;
  senderId: number;
  senderName: string;
  senderAvatar: string | null;
  content: string;
  type: string;
  /** sent | delivered | seen (tính theo người nhận). */
  status: string;
  mediaUrl: string;
  fileName: string;
  fileSize: number;
  meta: Record<string, any> | null;
  createdAt: string;
  isRecalled: boolean;
  isPinned: boolean;
  readBy: Array<{ userId: number; at?: string }>;
  replyTo: { id: string; senderId: number; senderName: string; content: string; type?: string } | null;
  reactions: MessageReaction[];
};

export type AppNotification = {
  id: string;
  type?: string;
  title: string;
  body?: string;
  isRead: boolean;
  meta?: { postId?: string; commentId?: string; actorId?: number; conversationId?: string; [key: string]: unknown } | null;
  createdAt: string;
};

export type Friend = { id: number; name: string; username?: string | null; avatarUrl?: string | null; status: string; requestedByMe: boolean };
