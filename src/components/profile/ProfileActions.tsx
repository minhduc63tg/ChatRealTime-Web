"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/primitives";
import { Menu } from "@/components/ui/Dialog";
import { IconButton } from "@/components/ui/primitives";
import { useAuth } from "@/components/providers/AuthProvider";
import { errorMessage, useToast } from "@/components/providers/ToastProvider";
import { useLoginPrompt } from "@/components/post/LoginPrompt";
import { ReportDialog } from "@/components/post/PostMenu";
import { api } from "@/lib/client-api";
import type { Relationship } from "@/shared/types";
import { FEATURES } from "@/lib/features";

/** Nút trên trang hồ sơ: kết bạn / nhắn tin / chặn (khách → gợi ý đăng nhập; chính mình → sửa hồ sơ). */
export function ProfileActions({ userId, username, displayName }: { userId: number; username: string; displayName: string }) {
  const { user } = useAuth();
  const prompt = useLoginPrompt();
  const toast = useToast();
  const router = useRouter();
  const [rel, setRel] = useState<Relationship | null>(null);
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(false);
  const [reporting, setReporting] = useState(false);

  const load = useCallback(() => {
    if (!user || user.id === userId) return;
    api.userRelationship(userId).then(setRel).catch(() => setRel(null));
  }, [user, userId]);
  useEffect(load, [load]);

  if (!user) {
    return (
      <div className="flex gap-2">
        <Button leftIcon="userAdd" onClick={() => prompt(`kết bạn với ${displayName}`)}>
          Kết bạn
        </Button>
        {FEATURES.messages ? (
          <Button variant="secondary" leftIcon="chat" onClick={() => prompt(`nhắn tin cho ${displayName}`)}>
            Nhắn tin
          </Button>
        ) : null}
      </div>
    );
  }
  if (user.id === userId) {
    return FEATURES.settings ? (
      <Link href="/settings">
        <Button variant="secondary" leftIcon="edit">
          Chỉnh sửa hồ sơ
        </Button>
      </Link>
    ) : null;
  }

  const run = async (fn: () => Promise<unknown>, success?: string) => {
    setBusy(true);
    try {
      await fn();
      if (success) toast.show(success, "success");
      load();
    } catch (error) {
      toast.show(errorMessage(error), "error");
    } finally {
      setBusy(false);
    }
  };

  const openChat = () =>
    run(async () => {
      const conversation = await api.createDirect(userId);
      router.push(`/messages/${conversation.id}`);
    });

  const status = rel?.status || "none";
  const friendButton =
    status === "friends" ? (
      <Button variant="secondary" leftIcon="checkCircle" loading={busy} onClick={() => window.confirm(`Hủy kết bạn với ${displayName}?`) && run(() => api.removeFriend(userId), "Đã hủy kết bạn")}>
        Bạn bè
      </Button>
    ) : status === "pending_sent" ? (
      <Button variant="secondary" leftIcon="time" loading={busy} onClick={() => run(() => api.removeFriend(userId), "Đã hủy lời mời")}>
        Đã gửi lời mời
      </Button>
    ) : status === "pending_received" ? (
      <Button leftIcon="check" loading={busy} onClick={() => run(() => api.acceptFriend(userId), "Đã chấp nhận lời mời")}>
        Chấp nhận
      </Button>
    ) : (
      <Button leftIcon="userAdd" loading={busy} disabled={rel?.isBlockedMe || rel?.isBlockedByMe} onClick={() => run(() => api.sendFriendRequest(userId), "Đã gửi lời mời kết bạn")}>
        Kết bạn
      </Button>
    );

  return (
    <div className="flex items-center gap-2">
      {friendButton}
      {FEATURES.messages ? (
        <Button variant="secondary" leftIcon="chat" onClick={() => void openChat()} disabled={rel?.isBlockedMe || rel?.isBlockedByMe}>
          Nhắn tin
        </Button>
      ) : null}
      <div className="relative">
        <IconButton icon="more" label="Tùy chọn khác" variant="soft" onClick={() => setMenu((v) => !v)} />
        <Menu
          open={menu}
          onClose={() => setMenu(false)}
          items={[
            {
              label: "Sao chép liên kết hồ sơ",
              onSelect: () => {
                void navigator.clipboard.writeText(`${window.location.origin}/@${username}`);
                toast.show("Đã sao chép liên kết", "success");
              },
            },
            rel?.isBlockedByMe
              ? { label: "Bỏ chặn", onSelect: () => void run(() => api.unblockUser(userId), "Đã bỏ chặn") }
              : { label: "Chặn", danger: true, onSelect: () => window.confirm(`Chặn ${displayName}?`) && void run(() => api.blockUser(userId), "Đã chặn người dùng") },
            { label: "Báo cáo", danger: true, onSelect: () => setReporting(true) },
          ]}
        />
      </div>
      <ReportDialog targetType="user" targetId={userId} open={reporting} onClose={() => setReporting(false)} />
    </div>
  );
}
