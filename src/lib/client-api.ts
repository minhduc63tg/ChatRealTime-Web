"use client";

import {
  mapAuthUser,
  mapConversation,
  mapFeedPost,
  mapMessage,
  mapNotification,
  mapPublicPost,
  mapAuthor,
  resolveAssetUrl,
} from "@/shared/mappers";
import type { AuthUser, Relationship } from "@/shared/types";

export class ApiError extends Error {
  constructor(message: string, public status: number, public data?: any) {
    super(message);
  }
}

/** Gọi backend qua BFF (/api/backend/*): cookie httpOnly tự đi kèm, token không lộ ra JS. */
export async function request<T = any>(path: string, init: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  const res = await fetch(`/api/backend${path.startsWith("/") ? path : `/${path}`}`, {
    method: init.method || "GET",
    headers: init.body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    credentials: "same-origin",
    signal: init.signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = Array.isArray(data?.message) ? data.message[0] : data?.message;
    if (res.status === 401 && typeof window !== "undefined") window.dispatchEvent(new Event("zc:unauthorized"));
    throw new ApiError(String(message || `Lỗi ${res.status}`), res.status, data);
  }
  return data as T;
}

const enc = encodeURIComponent;

export const api = {
  // ── Auth ─────────────────────────────────────────────
  me: () => request("/auth/me").then((r) => mapAuthUser(r.user ?? r)),
  login: (emailOrPhone: string, password: string) =>
    request("/auth/login", { method: "POST", body: { emailOrPhone, password } }).then((r) => mapAuthUser(r.user)),
  register: (payload: { emailOrPhone: string; password: string; fullName: string; dateOfBirth?: string; gender?: string }) =>
    request<{ requiresVerification?: boolean; emailOrPhone?: string; verificationCode?: string; message?: string; user?: any }>("/auth/register", {
      method: "POST",
      body: payload,
    }),
  verifyRegistration: (emailOrPhone: string, code: string) =>
    request("/auth/verify-registration", { method: "POST", body: { emailOrPhone, code } }).then((r) => mapAuthUser(r.user)),
  resendVerification: (emailOrPhone: string) =>
    request<{ message: string; verificationCode?: string }>("/auth/resend-verification", { method: "POST", body: { emailOrPhone } }),
  forgotPassword: (emailOrPhone: string) =>
    request<{ message: string; resetCode?: string }>("/auth/forgot-password", { method: "POST", body: { emailOrPhone } }),
  resetPassword: (emailOrPhone: string, code: string, newPassword: string) =>
    request<{ message: string }>("/auth/reset-password", { method: "POST", body: { emailOrPhone, code, newPassword } }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ message: string }>("/auth/change-password", { method: "POST", body: { currentPassword, newPassword } }),
  updateProfile: (payload: { fullName?: string; avatarUrl?: string; dateOfBirth?: string | null; gender?: number | null }) =>
    request("/auth/me", { method: "PUT", body: payload }).then((r) => mapAuthUser(r.user)),
  uploadAvatar: (payload: { fileName: string; contentType: string; base64Data: string }) =>
    request<{ fileUrl: string }>("/auth/avatar-upload-base64", { method: "POST", body: payload }).then((r) => r.fileUrl),
  logout: () =>
    fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }).then(() => undefined),
  checkUsername: (username: string) =>
    request<{ username: string; valid: boolean; available: boolean; message?: string }>(`/social/username/check?username=${enc(username)}`),
  changeUsername: (username: string) =>
    request("/social/username", { method: "PUT", body: { username } }).then((r) => mapAuthUser(r.user)),
  getSettings: () => request<{ settings: Record<string, boolean> }>("/social/settings").then((r) => r.settings),
  saveSettings: (payload: Record<string, boolean>) =>
    request<{ settings: Record<string, boolean> }>("/social/settings", { method: "PUT", body: payload }).then((r) => r.settings),

  // ── Bài viết ─────────────────────────────────────────
  feed: (limit = 40) => request<{ posts: any[] }>(`/social/feed?limit=${limit}`).then((r) => r.posts.map(mapFeedPost)),
  publicPost: (id: string) => request(`/public/posts/${enc(id)}`).then((r) => mapPublicPost(r.post)),
  publicComments: (id: string, page = 1) =>
    request(`/public/posts/${enc(id)}/comments?page=${page}&limit=30`).then((r) => ({
      ...r,
      comments: r.comments.map(function map(c: any): any {
        return { ...c, author: mapAuthor(c.author), replies: (c.replies || []).map(map) };
      }),
    })),
  userPostsPublic: (username: string, cursor?: string) =>
    request(`/public/users/${enc(username)}/posts?limit=10${cursor ? `&cursor=${enc(cursor)}` : ""}`).then((r) => ({
      ...r,
      posts: r.posts.map(mapPublicPost),
    })),
  createPost: (payload: { content?: string; mediaUrl?: string | null; visibility?: string; sharedPostId?: string }) =>
    request("/social/posts", { method: "POST", body: payload }).then((r) => mapFeedPost(r.post)),
  updatePost: (id: string, payload: { content?: string; mediaUrl?: string | null; visibility?: string }) =>
    request(`/social/posts/${enc(id)}`, { method: "PATCH", body: payload }).then((r) => mapFeedPost(r.post)),
  deletePost: (id: string) => request(`/social/posts/${enc(id)}`, { method: "DELETE" }),
  reactPost: (id: string, type = "like") => request(`/social/posts/${enc(id)}/reaction`, { method: "POST", body: { type } }).then((r) => mapFeedPost(r.post)),
  unreactPost: (id: string) => request(`/social/posts/${enc(id)}/reaction`, { method: "DELETE" }).then((r) => mapFeedPost(r.post)),
  postReactions: (id: string) =>
    request<{ reactions: any[] }>(`/social/posts/${enc(id)}/reactions`).then((r) =>
      r.reactions.map((x) => ({ ...x, avatarUrl: resolveAssetUrl(x.avatarUrl) })),
    ),
  savePost: (id: string) => request(`/social/posts/${enc(id)}/save`, { method: "POST" }),
  unsavePost: (id: string) => request(`/social/posts/${enc(id)}/save`, { method: "DELETE" }),
  savedPosts: () => request<{ posts: any[] }>("/social/posts/saved").then((r) => r.posts.map(mapFeedPost)),
  uploadPostMedia: (payload: { fileName: string; contentType: string; base64Data: string }) =>
    request<{ mediaUrl: string }>("/social/posts/upload-base64", { method: "POST", body: payload }).then((r) => r.mediaUrl),
  addComment: (postId: string, content: string, parentCommentId?: string | null, imageUrl?: string | null) =>
    request(`/social/posts/${enc(postId)}/comments`, { method: "POST", body: { content, parentCommentId: parentCommentId || null, imageUrl: imageUrl || null } }),
  deleteComment: (id: string) => request(`/social/comments/${enc(id)}`, { method: "DELETE" }),
  reactComment: (id: string, type = "like") => request(`/social/comments/${enc(id)}/reaction`, { method: "POST", body: { type } }),
  unreactComment: (id: string) => request(`/social/comments/${enc(id)}/reaction`, { method: "DELETE" }),
  uploadCommentImage: (payload: { fileName: string; contentType: string; base64Data: string }) =>
    request<{ mediaUrl: string }>("/social/comments/upload-base64", { method: "POST", body: payload }).then((r) => r.mediaUrl),
  report: (payload: { targetType: string; targetId: string | number; reason: string; details?: string }) =>
    request<{ message: string }>("/social/reports", { method: "POST", body: payload }),

  // ── Người dùng / bạn bè ──────────────────────────────
  userRelationship: (userId: number) =>
    request<{ user: any; relationship: Relationship }>(`/social/users/${userId}/profile`).then((r) => r.relationship),
  searchUsers: (q: string) =>
    request<{ users: any[] }>(`/social/users/search?q=${enc(q)}`).then((r) =>
      r.users.map((u) => ({ ...u, avatarUrl: resolveAssetUrl(u.avatarUrl) })),
    ),
  friends: () =>
    request<{ friends: any[] }>("/social/friends").then((r) =>
      r.friends.map((f) => ({
        id: Number(f.id || f.userId || 0),
        name: String(f.fullName || f.displayName || "Người dùng"),
        username: f.username || null,
        avatarUrl: resolveAssetUrl(f.avatarUrl),
        status: String(f.status || "accepted"),
        requestedByMe: Boolean(f.requestedByMe),
        isOnline: Boolean(f.isOnline),
        lastActiveAt: f.lastActiveAt || null,
      })),
    ),
  friendRequests: () =>
    request<{ requests: any[] }>("/social/friends/requests").then((r) =>
      (r.requests || []).map((x) => ({ ...x, avatarUrl: resolveAssetUrl(x.avatarUrl) })),
    ),
  sendFriendRequest: (userId: number) => request("/social/friends/request", { method: "POST", body: { userId } }),
  acceptFriend: (userId: number) => request(`/social/friends/${userId}/accept`, { method: "POST" }),
  removeFriend: (userId: number) => request(`/social/friends/${userId}`, { method: "DELETE" }),
  blockUser: (userId: number) => request(`/social/users/${userId}/block`, { method: "POST" }),
  unblockUser: (userId: number) => request(`/social/users/${userId}/block`, { method: "DELETE" }),
  blockedUsers: () =>
    request<{ users: any[] }>("/social/blocked-users").then((r) =>
      (r.users || []).map((u: any) => ({ ...u, avatarUrl: resolveAssetUrl(u.avatarUrl) })),
    ),

  // ── Thông báo ────────────────────────────────────────
  notifications: () => request<{ notifications: any[] }>("/social/notifications").then((r) => r.notifications.map(mapNotification)),
  readNotification: (id: string) => request(`/social/notifications/${enc(id)}/read`, { method: "PATCH" }),
  readAllNotifications: () => request("/social/notifications/read-all", { method: "PATCH" }),
  deleteNotification: (id: string) => request(`/social/notifications/${enc(id)}`, { method: "DELETE" }),

  // ── Chat ─────────────────────────────────────────────
  conversations: () => request<{ conversations: any[] }>("/chat/conversations").then((r) => r.conversations.map(mapConversation)),
  conversation: (id: string) => request(`/chat/conversations/${enc(id)}`).then((r) => mapConversation(r.conversation)),
  createDirect: (userId: number) => request("/chat/conversations/direct", { method: "POST", body: { userId } }).then((r) => mapConversation(r.conversation)),
  createGroup: (name: string, memberIds: number[]) =>
    request("/chat/conversations/group", { method: "POST", body: { name, memberIds } }).then((r) => mapConversation(r.conversation)),
  messages: (conversationId: string, opts: { beforeId?: string; limit?: number; q?: string } = {}, viewerId?: number) => {
    const qs = new URLSearchParams();
    if (opts.beforeId) qs.set("beforeId", opts.beforeId);
    qs.set("limit", String(opts.limit || 30));
    if (opts.q) qs.set("q", opts.q);
    return request<{ messages: any[] }>(`/chat/conversations/${enc(conversationId)}/messages?${qs}`).then((r) =>
      r.messages.map((m) => mapMessage(m, viewerId)),
    );
  },
  sendMessage: (
    conversationId: string,
    payload: { type?: string; text?: string; mediaUrl?: string; fileName?: string; fileSize?: number; mimeType?: string; replyToId?: string; meta?: any },
    viewerId?: number,
  ) => request(`/chat/conversations/${enc(conversationId)}/messages`, { method: "POST", body: payload }).then((r) => mapMessage(r.message, viewerId)),
  uploadChatFile: (conversationId: string, payload: { fileName: string; contentType: string; base64Data: string }) =>
    request<{ fileUrl: string; fileName?: string; size?: number; contentType?: string }>(`/chat/conversations/${enc(conversationId)}/messages/upload-base64`, {
      method: "POST",
      body: payload,
    }),
  markRead: (conversationId: string, lastReadMessageId?: string) =>
    request(`/chat/conversations/${enc(conversationId)}/messages/read`, { method: "PATCH", body: lastReadMessageId ? { lastReadMessageId } : {} }),
  /** Xóa tin ở phía mình. */
  deleteMessage: (id: string) => request(`/chat/messages/${enc(id)}`, { method: "DELETE" }),
  sharedContent: (conversationId: string, viewerId?: number) =>
    request<{ photosVideos: any[]; files: any[]; links: any[] }>(`/chat/conversations/${enc(conversationId)}/shared`).then((r) => ({
      photosVideos: (r.photosVideos || []).map((m) => mapMessage(m, viewerId)),
      files: (r.files || []).map((m) => mapMessage(m, viewerId)),
      links: (r.links || []).map((m) => mapMessage(m, viewerId)),
    })),
  setNickname: (id: string, userId: number, nickname: string | null) =>
    request(`/chat/conversations/${enc(id)}/members/${userId}/nickname`, { method: "PATCH", body: { nickname } }),
  recallMessage: (id: string, scope: "me" | "all" = "all") => request(`/chat/messages/${enc(id)}/recall`, { method: "PATCH", body: { scope } }),
  reactMessage: (id: string, type: string) => request(`/chat/messages/${enc(id)}/reaction`, { method: "POST", body: { type } }),
  unreactMessage: (id: string) => request(`/chat/messages/${enc(id)}/reaction`, { method: "DELETE" }),
  pinMessage: (id: string, pinned: boolean) => request(`/chat/messages/${enc(id)}/pin`, { method: pinned ? "PATCH" : "DELETE" }),
  forwardMessage: (id: string, targetConversationId: string) =>
    request(`/chat/messages/${enc(id)}/forward`, { method: "POST", body: { targetConversationId } }),
  pinConversation: (id: string, pinned: boolean) => request(`/chat/conversations/${enc(id)}/pin`, { method: pinned ? "PATCH" : "DELETE" }),
  muteConversation: (id: string, muted: boolean) => request(`/chat/conversations/${enc(id)}/mute`, { method: "PATCH", body: { muted, mutedUntil: null } }),
  clearConversation: (id: string) => request(`/chat/conversations/${enc(id)}/messages`, { method: "DELETE" }),
  renameGroup: (id: string, name: string) => request(`/chat/conversations/${enc(id)}/profile`, { method: "PATCH", body: { name } }),
  addMember: (id: string, userId: number) => request(`/chat/conversations/${enc(id)}/members`, { method: "POST", body: { userId } }),
  removeMember: (id: string, userId: number) => request(`/chat/conversations/${enc(id)}/members/${userId}`, { method: "DELETE" }),
  setDeputy: (id: string, userId: number | null) => request(`/chat/conversations/${enc(id)}/deputy`, { method: "PATCH", body: { userId } }),
  transferLeader: (id: string, userId: number) => request(`/chat/conversations/${enc(id)}/leader`, { method: "PATCH", body: { userId } }),
  leaveGroup: (id: string) => request(`/chat/conversations/${enc(id)}/leave`, { method: "DELETE" }),
  dissolveGroup: (id: string) => request(`/chat/conversations/${enc(id)}`, { method: "DELETE" }),
  logCall: (payload: Record<string, unknown>) => request("/social/calls", { method: "POST", body: payload }),

  // ── AI ───────────────────────────────────────────────
  aiChat: (message: string, history: Array<{ role: "user" | "model"; text: string }>) =>
    request<{ reply: string }>("/social/ai/support", { method: "POST", body: { message, history } }),
  aiHistory: () => request<any>("/social/ai/history"),
  summarize: (messages: Array<{ sender: string; content: string; timestamp?: string }>) =>
    request<{ summary: string }>("/social/ai/summarize", { method: "POST", body: { messages } }),
  suggestReplies: (messages: Array<{ sender: string; content: string }>, currentUserName: string) =>
    request<{ suggestions: string[] }>("/social/ai/suggest-replies", { method: "POST", body: { messages, currentUserName } }),
  translate: (text: string, targetLanguage = "vi") =>
    request<{ translatedText: string; detectedLanguage: string }>("/social/ai/translate", { method: "POST", body: { text, targetLanguage } }),

  // ── Quản trị & kiểm duyệt (W7) ──────────────────────
  // Admin dùng /admin/*, kiểm duyệt viên dùng /moderator/*; quyền thật do backend kiểm tra (S10).
  adminDashboard: () => request<{ stats: Record<string, number>; recentUsers: StaffUser[]; recentReports: StaffReport[] }>("/admin/dashboard"),
  modDashboard: () => request<{ stats: Record<string, number>; reports: StaffReport[]; reportedUsers: StaffUser[] }>("/moderator/dashboard"),
  reports: (scope: "admin" | "moderator", status?: string) =>
    request<{ reports: StaffReport[] }>(`/${scope}/reports${status && status !== "all" ? `?status=${enc(status)}` : ""}`).then((r) => r.reports),
  reportDetail: (id: number) => request<{ report: StaffReport }>(`/moderator/reports/${id}`).then((r) => r.report),
  reviewReport: (id: number, status: string, resolutionNote?: string) =>
    request(`/moderator/reports/${id}/status`, { method: "PATCH", body: { status, resolutionNote } }),
  assignReport: (id: number, assignedTo: number | null) => request(`/admin/reports/${id}/assign`, { method: "PATCH", body: { assignedTo } }),
  moderatePost: (id: string, status: "published" | "hidden" | "deleted", resolutionNote?: string) =>
    request(`/social/moderation/posts/${enc(id)}`, { method: "PATCH", body: { status, resolutionNote } }),
  staffUsers: (scope: "admin" | "moderator", q = "", limit = 50) =>
    request<{ users: StaffUser[] }>(`/${scope}/users?limit=${limit}${q ? `&q=${enc(q)}` : ""}`).then((r) =>
      r.users.map((u) => ({ ...u, avatarUrl: resolveAssetUrl(u.avatarUrl) })),
    ),
  modUserAction: (id: number, action: "warn" | "restrict" | "temp-lock" | "restore", reason?: string) =>
    request(`/moderator/users/${id}/${action}`, { method: "PATCH", body: reason ? { reason } : {} }),
  adminUpdateUser: (id: number, payload: { accountStatus?: string; role?: string; reason?: string; restrictionReason?: string | null; lockedUntil?: string | null }) =>
    request(`/admin/users/${id}/status`, { method: "PATCH", body: payload }),
  adminDeleteUser: (id: number) => request(`/admin/users/${id}`, { method: "DELETE" }),
  adminPosts: (q?: string, status?: string) => {
    const qs = new URLSearchParams({ limit: "100" });
    if (q) qs.set("q", q);
    if (status && status !== "all") qs.set("status", status);
    return request<{ posts: any[] }>(`/social/admin/posts?${qs}`).then((r) => r.posts.map(mapFeedPost));
  },
  moderators: () => request<{ moderators: StaffUser[] }>("/admin/moderators").then((r) => r.moderators),
  createModerator: (payload: { username: string; password: string; displayName?: string; email?: string }) =>
    request("/admin/moderators", { method: "POST", body: payload }),
  updateModerator: (id: number, payload: { permissions?: string[]; role?: "MODERATOR" | "USER"; accountStatus?: string }) =>
    request(`/admin/moderators/${id}/permissions`, { method: "PATCH", body: payload }),
  auditLogs: (limit = 200) => request<{ logs: AuditLogEntry[] }>(`/admin/audit-logs?limit=${limit}`).then((r) => r.logs),
  systemSettings: () => request<{ settings: Record<string, boolean>; updatedAt: string | null }>("/admin/settings"),
  saveSystemSettings: (settings: Record<string, boolean>) =>
    request<{ settings: Record<string, boolean> }>("/admin/settings", { method: "PATCH", body: { settings } }).then((r) => r.settings),
};

export type Me = AuthUser;

export type StaffUser = {
  id: number;
  username: string | null;
  email: string | null;
  phone: string | null;
  fullName: string;
  avatarUrl: string | null;
  role: string;
  accountStatus: string;
  isVerified: boolean;
  lockedUntil: string | null;
  warningCount: number;
  restrictionReason: string | null;
  permissions: string[];
};

export type StaffReport = {
  id: number;
  reportId: number;
  status: "PENDING" | "IN_REVIEW" | "REVIEWED" | "RESOLVED" | "REJECTED";
  targetType: "post" | "comment" | "message" | "user" | string;
  targetId: string;
  reason: string | null;
  details: string | null;
  resolutionNote: string | null;
  createdAt: string;
  updatedAt: string | null;
  userId: number;
  reporterName: string | null;
  reviewerName: string | null;
  assignedTo: number | null;
  assigneeName: string | null;
  target?: {
    type: string;
    id: string;
    exists: boolean;
    content?: string;
    mediaUrl?: string | null;
    status?: string;
    visibility?: string;
    postId?: string | null;
    createdAt?: string;
    author?: { id: number; username: string | null; fullName: string; avatarUrl: string | null; role: string; accountStatus: string; warningCount: number };
  };
};

export type AuditLogEntry = {
  auditLogId: number;
  actorId: number | null;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string | null;
  description: string | null;
  createdAt: string;
};
