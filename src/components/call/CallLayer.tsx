"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useSocket } from "@/components/providers/SocketProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { api } from "@/lib/client-api";
import { FEATURES } from "@/lib/features";
import { startRingtone, stopRingtone } from "@/lib/ringtone";
import {
  GROUP_CALL_MAX_PARTICIPANTS,
  addRemoteCandidate,
  applyRemoteDescription,
  buildPeerConnection,
  callSession,
  closePeer,
  configureCallEngine,
  createAnswer,
  createOffer,
  describeMediaError,
  ensureLocalStream,
  listCameras,
  resetCallSession,
  setCameraEnabled,
  setMicEnabled,
  switchCamera as switchCameraTrack,
  type CallType,
  type RemoteStreamEntry,
} from "@/lib/call-engine";
import type { Conversation } from "@/shared/types";

/** Màn gọi chỉ nạp khi thực sự có cuộc gọi (giảm JS cho mọi trang). */
const CallScreen = dynamic(() => import("./CallScreen").then((m) => m.CallScreen), { ssr: false });

export type CallMode = "private" | "group";
export type CallPhase = "idle" | "ringing" | "calling" | "connecting" | "connected";

export type CallInfo = {
  conversationId: string;
  callType: CallType;
  mode: CallMode;
  title: string;
  avatarUrl: string | null;
  targetUserIds: number[];
  /** Chỉ với cuộc gọi đến. */
  fromUserId?: number;
  offer?: RTCSessionDescriptionInit;
};

export type RemoteMedia = Record<number, { micMuted?: boolean; cameraOff?: boolean }>;

type CallStatus = "completed" | "missed" | "rejected" | "no_answer" | "cancelled" | "failed";

const NO_ANSWER_TIMEOUT_MS = 30_000;

/** Hỏi server user có online không (ack); quá 1.2s coi như offline — giống mobile. */
function checkPresence(socket: { emit: (...args: any[]) => void }, userId: number): Promise<boolean> {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(false), 1200);
    // `reachable`: đang kết nối và có chung hội thoại — gọi được kể cả khi người kia ẩn trạng thái hoạt động.
    socket.emit("presence:check", { userId }, (res: { online?: boolean; reachable?: boolean }) => {
      clearTimeout(t);
      resolve(Boolean(res?.reachable ?? res?.online));
    });
  });
}

/**
 * Lớp gọi thoại/video toàn cục (W6): nghe tín hiệu cuộc gọi ở mọi trang khi đã đăng nhập,
 * hiện màn gọi đến/đi/đang gọi. Giao thức giống mobile (useWebRTCCall.ts) để gọi chéo web ↔ mobile.
 */
export function CallLayer() {
  const { user } = useAuth();
  const { socket, connected } = useSocket();
  const toast = useToast();
  const selfId = Number(user?.id || 0);

  const [call, setCall] = useState<CallInfo | null>(null);
  const [phase, setPhase] = useState<CallPhase>("idle");
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<RemoteStreamEntry[]>([]);
  const [remoteMedia, setRemoteMedia] = useState<RemoteMedia>({});
  const [names, setNames] = useState<Record<number, string>>({});
  const [micMuted, setMicMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [canSwitchCamera, setCanSwitchCamera] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const callRef = useRef<CallInfo | null>(null);
  const phaseRef = useRef<CallPhase>("idle");
  const answeredRef = useRef(false);
  const noAnswerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const conversations = useRef(new Map<string, Conversation>());
  const logRef = useRef<{ conversationId: string; callType: CallType; mode: CallMode; startedAt: number; answeredAt: number | null; targets: number[]; title: string; logged: boolean } | null>(null);
  useEffect(() => {
    callRef.current = call;
    phaseRef.current = phase;
  }, [call, phase]);

  const loadConversation = useCallback(async (id: string) => {
    const cached = conversations.current.get(id);
    if (cached) return cached;
    const c = await api.conversation(id);
    conversations.current.set(id, c);
    setNames((prev) => {
      const next = { ...prev };
      c.members.forEach((m) => (next[m.userId] ||= m.fullName));
      return next;
    });
    return c;
  }, []);

  const titleOf = useCallback(
    (c: Conversation) => (c.isGroup ? c.name || "Nhóm" : c.members.find((m) => m.userId !== selfId)?.fullName || c.name || "Người dùng"),
    [selfId],
  );
  const avatarOf = useCallback((c: Conversation) => (c.isGroup ? c.avatarUrl || null : c.members.find((m) => m.userId !== selfId)?.avatarUrl || null), [selfId]);

  // Ghi lịch sử cuộc gọi (chỉ phía người gọi), cùng payload với mobile.
  const logCall = useCallback(
    (status: CallStatus) => {
      const meta = logRef.current;
      if (!meta || meta.logged) return;
      meta.logged = true;
      const members = conversations.current.get(meta.conversationId)?.members.map((m) => m.userId) || [];
      void api
        .logCall({
          conversationId: meta.conversationId,
          initiatorId: selfId,
          participantIds: members.length ? members : [selfId, ...meta.targets],
          callType: meta.callType,
          mode: meta.mode,
          status,
          startedAt: meta.startedAt,
          answeredAt: meta.answeredAt,
          endedAt: Date.now(),
          durationSec: meta.answeredAt ? Math.max(0, Math.round((Date.now() - meta.answeredAt) / 1000)) : 0,
          withName: meta.title,
        })
        .catch(() => undefined);
    },
    [selfId],
  );

  const teardown = useCallback(() => {
    if (noAnswerTimer.current) clearTimeout(noAnswerTimer.current);
    noAnswerTimer.current = null;
    stopRingtone();
    resetCallSession();
    answeredRef.current = false;
    logRef.current = null;
    setCall(null);
    setPhase("idle");
    setLocalStream(null);
    setRemoteStreams([]);
    setRemoteMedia({});
    setMicMuted(false);
    setCameraOff(false);
    setSeconds(0);
    setMediaError(null);
    document.title = document.title.replace(/^📞 /, "");
  }, []);

  const setupEngine = useCallback(
    (conversationId: string, callType: CallType) => {
      configureCallEngine({
        socket,
        conversationId,
        callType,
        isAnswered: () => answeredRef.current,
        onRemoteStreamsChanged: setRemoteStreams,
        onPeerJoined: () => undefined,
        onPeerLeft: (userId) =>
          setRemoteMedia((prev) => {
            const next = { ...prev };
            delete next[userId];
            return next;
          }),
        onConnectionStateChange: (state) => answeredRef.current && setPhase(state),
      });
    },
    [socket],
  );

  const prepareMedia = useCallback(
    async (callType: CallType) => {
      try {
        const stream = await ensureLocalStream(callType);
        setLocalStream(stream);
        setCameraOff(stream.getVideoTracks().length === 0 || callType === "voice");
        setCanSwitchCamera((await listCameras()).length > 1);
        return stream;
      } catch (error) {
        setMediaError(describeMediaError(error, callType));
        return null;
      }
    },
    [],
  );

  // ── Gọi đi ────────────────────────────────────────────
  const startCall = useCallback(
    async (conversationId: string, callType: CallType) => {
      if (!socket || !connected || !selfId) return toast.show("Đang kết nối máy chủ, thử lại sau ít giây.", "error");
      if (callRef.current) return toast.show("Bạn đang trong một cuộc gọi khác.", "error");
      let conv: Conversation;
      try {
        conv = await loadConversation(conversationId);
      } catch {
        return toast.show("Không tải được thông tin cuộc trò chuyện.", "error");
      }
      const mode: CallMode = conv.isGroup ? "group" : "private";
      const targets = conv.members.map((m) => m.userId).filter((id) => id > 0 && id !== selfId);
      if (!targets.length) return toast.show("Không có người nhận.", "error");
      if (mode === "group" && targets.length + 1 > GROUP_CALL_MAX_PARTICIPANTS) {
        return toast.show(`Cuộc gọi nhóm hỗ trợ tối đa ${GROUP_CALL_MAX_PARTICIPANTS} người.`, "error");
      }
      // Backend bỏ qua offer tới người offline (không báo lại) → kiểm tra trước.
      const presence = await Promise.all(targets.map(async (id) => ((await checkPresence(socket, id)) ? id : 0)));
      const onlineTargets = presence.filter(Boolean);
      if (!onlineTargets.length) {
        return toast.show(mode === "group" ? "Không có thành viên nào đang trực tuyến." : `${titleOf(conv)} hiện không trực tuyến.`, "error");
      }

      const info: CallInfo = { conversationId, callType, mode, title: titleOf(conv), avatarUrl: avatarOf(conv), targetUserIds: onlineTargets };
      setCall(info);
      setPhase(mode === "group" ? "connecting" : "calling");
      logRef.current = { conversationId, callType, mode, startedAt: Date.now(), answeredAt: null, targets: onlineTargets, title: info.title, logged: false };
      socket.emit("join-conversation", conversationId);
      setupEngine(conversationId, callType);
      if (!(await prepareMedia(callType))) return;

      for (const targetUserId of onlineTargets) {
        const pc = await buildPeerConnection(targetUserId, callType, conversationId);
        if (!pc) continue;
        const offer = await createOffer(targetUserId);
        socket.emit("call:offer", { targetUserId, conversationId, callType, offer, platform: "web", fromUserName: user?.fullName });
        socket.emit(mode === "group" ? "group_call_started" : "call_started", { targetUserId, conversationId, callType });
      }
      socket.emit("call:join", { conversationId, callType, mode, micMuted: false, cameraOff: callType === "voice" });
      if (mode === "group") {
        socket.emit("call:participants", { conversationId, participantCount: 1 + onlineTargets.length, participantIds: [selfId, ...onlineTargets] });
      } else {
        startRingtone("outgoing");
        noAnswerTimer.current = setTimeout(() => {
          if (answeredRef.current) return;
          onlineTargets.forEach((targetUserId) => socket.emit("call:end", { conversationId, targetUserId, fromUserId: selfId, reason: "no_answer" }));
          logCall("no_answer");
          teardown();
          toast.show("Không có phản hồi.", "info");
        }, NO_ANSWER_TIMEOUT_MS);
      }
    },
    [socket, connected, selfId, user?.fullName, toast, loadConversation, titleOf, avatarOf, setupEngine, prepareMedia, logCall, teardown],
  );

  // Nút gọi trong khung chat phát sự kiện zc:start-call.
  useEffect(() => {
    const onStart = (e: Event) => {
      const detail = (e as CustomEvent<{ conversationId: string; callType: CallType }>).detail;
      if (detail?.conversationId) void startCall(detail.conversationId, detail.callType === "voice" ? "voice" : "video");
    };
    window.addEventListener("zc:start-call", onStart);
    return () => window.removeEventListener("zc:start-call", onStart);
  }, [startCall]);

  // ── Nhận cuộc gọi ─────────────────────────────────────
  const accept = useCallback(async () => {
    const info = callRef.current;
    if (!socket || !info?.offer || !info.fromUserId) return;
    stopRingtone();
    setupEngine(info.conversationId, info.callType);
    setPhase("connecting");
    if (!(await prepareMedia(info.callType))) {
      socket.emit("call:reject", { conversationId: info.conversationId, targetUserId: info.fromUserId, fromUserId: selfId, reason: "error" });
      return;
    }
    const pc = await buildPeerConnection(info.fromUserId, info.callType, info.conversationId);
    if (pc) {
      await applyRemoteDescription(info.fromUserId, info.offer);
      const answer = await createAnswer(info.fromUserId);
      socket.emit("call:answer", { targetUserId: info.fromUserId, conversationId: info.conversationId, answer, callType: info.callType, mode: info.mode, answeredAt: Date.now() });
    }
    socket.emit("call:join", { conversationId: info.conversationId, callType: info.callType, mode: info.mode, micMuted: false, cameraOff: info.callType === "voice" });
    socket.emit(info.mode === "group" ? "group_call_joined" : "call_joined", { conversationId: info.conversationId, callType: info.callType });
    answeredRef.current = true;
    setCall({ ...info, offer: undefined });
  }, [socket, selfId, setupEngine, prepareMedia]);

  const decline = useCallback(() => {
    const info = callRef.current;
    if (socket && info?.fromUserId) {
      socket.emit("call:reject", { conversationId: info.conversationId, targetUserId: info.fromUserId, fromUserId: selfId, reason: "rejected" });
    }
    teardown();
  }, [socket, selfId, teardown]);

  const hangup = useCallback(() => {
    const info = callRef.current;
    if (socket && info) {
      if (info.mode === "group" && answeredRef.current) {
        socket.emit("group_call_left", { conversationId: info.conversationId, fromUserId: selfId });
      } else {
        info.targetUserIds.forEach((targetUserId) =>
          socket.emit("call:end", { conversationId: info.conversationId, targetUserId, fromUserId: selfId, reason: answeredRef.current ? "ended" : "cancelled" }),
        );
      }
      logCall(answeredRef.current ? "completed" : "cancelled");
    }
    teardown();
  }, [socket, selfId, logCall, teardown]);

  // Mesh nhóm: người có id nhỏ hơn chủ động gửi offer cho người mới.
  const meshInitiate = useCallback(
    async (otherId: number) => {
      const info = callRef.current;
      if (!socket || !info || !answeredRef.current || otherId <= 0 || otherId === selfId) return;
      if (callSession.peers.has(otherId) || selfId > otherId) return;
      const pc = await buildPeerConnection(otherId, info.callType, info.conversationId);
      if (!pc) return;
      const offer = await createOffer(otherId);
      socket.emit("call:offer", { targetUserId: otherId, conversationId: info.conversationId, callType: info.callType, offer, platform: "web", fromUserName: user?.fullName });
    },
    [socket, selfId, user?.fullName],
  );

  // ── Tín hiệu từ server ────────────────────────────────
  useEffect(() => {
    if (!socket || !selfId || !FEATURES.calls) return;

    const onOffer = async (raw: any) => {
      const fromUserId = Number(raw?.fromUserId || 0);
      const conversationId = String(raw?.conversationId || "").trim();
      const offer = raw?.offer?.sdp ? { type: "offer" as const, sdp: String(raw.offer.sdp) } : null;
      if (!fromUserId || fromUserId === selfId || !conversationId || !offer) return;
      const callType: CallType = raw?.callType === "voice" ? "voice" : "video";
      const active = callRef.current;

      // Đang trong cuộc gọi của hội thoại này (mesh nhóm / renegotiate) → tự trả lời.
      if (answeredRef.current && active && active.conversationId === conversationId) {
        const pc = await buildPeerConnection(fromUserId, active.callType, conversationId);
        if (!pc) return;
        await applyRemoteDescription(fromUserId, offer);
        const answer = await createAnswer(fromUserId);
        socket.emit("call:answer", { targetUserId: fromUserId, conversationId, answer });
        if (raw?.fromUserName) setNames((prev) => ({ ...prev, [fromUserId]: String(raw.fromUserName) }));
        return;
      }
      if (active) {
        socket.emit("call:reject", { conversationId, targetUserId: fromUserId, fromUserId: selfId, reason: "busy" });
        return;
      }

      socket.emit("join-conversation", conversationId);
      const fromName = String(raw?.fromUserName || names[fromUserId] || "Người dùng");
      const base: CallInfo = { conversationId, callType, mode: "private", title: fromName, avatarUrl: null, targetUserIds: [fromUserId], fromUserId, offer };
      setCall(base);
      setPhase("ringing");
      startRingtone("incoming");
      if (!document.title.startsWith("📞")) document.title = `📞 ${document.title}`;
      if (document.visibilityState === "hidden" && "Notification" in window && Notification.permission === "granted") {
        try {
          new Notification(`${fromName} đang gọi ${callType === "video" ? "video" : "thoại"}`, { body: "Mở ZChat để trả lời", tag: `call-${conversationId}` });
        } catch {
          /* trình duyệt không hỗ trợ */
        }
      }
      loadConversation(conversationId)
        .then((conv) => {
          setCall((prev) =>
            prev && prev.conversationId === conversationId && !answeredRef.current
              ? { ...prev, mode: conv.isGroup ? "group" : "private", title: conv.isGroup ? conv.name || "Nhóm" : prev.title, avatarUrl: avatarOf(conv) }
              : prev,
          );
          setNames((prev) => ({ ...prev, [fromUserId]: conv.members.find((m) => m.userId === fromUserId)?.fullName || fromName }));
        })
        .catch(() => undefined);
    };

    const onAnswer = async (raw: any) => {
      const fromUserId = Number(raw?.fromUserId || 0);
      const info = callRef.current;
      if (!fromUserId || !info || String(raw?.conversationId || info.conversationId) !== info.conversationId) return;
      // Chính mình trả lời trên thiết bị/tab khác → tab này thôi đổ chuông.
      if (fromUserId === selfId) return;
      try {
        if (raw?.answer?.sdp) await applyRemoteDescription(fromUserId, { type: "answer", sdp: String(raw.answer.sdp) });
      } catch {
        /* answer đến muộn */
      }
      if (logRef.current && !logRef.current.answeredAt) logRef.current.answeredAt = Number(raw?.answeredAt) || Date.now();
      answeredRef.current = true;
      if (noAnswerTimer.current) clearTimeout(noAnswerTimer.current);
      stopRingtone();
      setPhase("connected");
    };

    const onAnsweredElsewhere = (raw: any) => {
      const info = callRef.current;
      if (Number(raw?.answeredByUserId || raw?.fromUserId) === selfId && info && !answeredRef.current && phaseRef.current === "ringing") {
        teardown();
        toast.show("Cuộc gọi đã được trả lời trên thiết bị khác.", "info");
      }
    };

    const onIce = (raw: any) => {
      const fromUserId = Number(raw?.fromUserId || 0);
      if (fromUserId && raw?.candidate) void addRemoteCandidate(fromUserId, raw.candidate);
    };

    const onRemoteEnd = (raw: any) => {
      const info = callRef.current;
      const fromUserId = Number(raw?.fromUserId || 0);
      if (!info || String(raw?.conversationId || "") !== info.conversationId) return;
      if (fromUserId === selfId && answeredRef.current) return; // tín hiệu của chính mình vọng lại
      if (info.mode === "group" && answeredRef.current && fromUserId && fromUserId !== selfId) {
        closePeer(fromUserId);
        return;
      }
      const ringing = phaseRef.current === "ringing";
      logCall(answeredRef.current ? "completed" : "cancelled");
      teardown();
      toast.show(ringing ? "Cuộc gọi nhỡ." : "Cuộc gọi đã kết thúc.", "info");
    };

    const onReject = (raw: any) => {
      const info = callRef.current;
      if (!info || String(raw?.conversationId || "") !== info.conversationId) return;
      // Mình từ chối trên thiết bị khác → tab này thôi đổ chuông.
      if (Number(raw?.fromUserId) === selfId) {
        if (phaseRef.current === "ringing") teardown();
        return;
      }
      if (answeredRef.current || info.mode === "group") return;
      logCall("rejected");
      teardown();
      toast.show(raw?.reason === "busy" ? "Người nhận đang bận cuộc gọi khác." : "Người nhận đã từ chối cuộc gọi.", "info");
    };

    const onJoin = (raw: any) => {
      const id = Number(raw?.fromUserId || 0);
      if (id && id !== selfId) void meshInitiate(id);
    };

    const onParticipants = (raw: any) => {
      const info = callRef.current;
      if (!info || String(raw?.conversationId || "") !== info.conversationId) return;
      (raw?.participantIds || []).map(Number).forEach((id: number) => id && id !== selfId && void meshInitiate(id));
      if (Array.isArray(raw?.participants)) {
        setRemoteMedia((prev) => {
          const next = { ...prev };
          for (const p of raw.participants) {
            const id = Number(p?.userId || 0);
            if (id && id !== selfId) next[id] = { micMuted: Boolean(p.micMuted), cameraOff: Boolean(p.cameraOff) };
          }
          return next;
        });
      }
    };

    const media = (patch: (raw: any) => { micMuted?: boolean; cameraOff?: boolean }) => (raw: any) => {
      const id = Number(raw?.fromUserId || 0);
      if (id && id !== selfId) setRemoteMedia((prev) => ({ ...prev, [id]: { ...prev[id], ...patch(raw) } }));
    };
    const onMuted = media((raw) => ({ micMuted: raw?.micMuted !== false }));
    const onCamOff = media(() => ({ cameraOff: true }));
    const onCamOn = media(() => ({ cameraOff: false }));

    const handlers: Array<[string, (raw: any) => void]> = [
      ["call:offer", onOffer],
      ["call:answer", onAnswer],
      ["call:answered", onAnsweredElsewhere],
      ["call:ice-candidate", onIce],
      ["call:end", onRemoteEnd],
      ["call:ended", onRemoteEnd],
      ["call:left", onRemoteEnd],
      ["call:reject", onReject],
      ["call:join", onJoin],
      ["call:participants", onParticipants],
      ["participant_muted", onMuted],
      ["participant_camera_off", onCamOff],
      ["participant_camera_on", onCamOn],
    ];
    handlers.forEach(([event, fn]) => socket.on(event, fn));
    return () => handlers.forEach(([event, fn]) => socket.off(event, fn));
  }, [socket, selfId, names, toast, loadConversation, avatarOf, meshInitiate, logCall, teardown]);

  // Đăng xuất / mất phiên khi đang gọi → dọn sạch.
  useEffect(() => {
    if (!user && callRef.current) teardown();
  }, [user, teardown]);

  // Đóng tab khi đang gọi → báo bên kia.
  useEffect(() => {
    const onUnload = () => {
      if (callRef.current) hangup();
    };
    window.addEventListener("pagehide", onUnload);
    return () => window.removeEventListener("pagehide", onUnload);
  }, [hangup]);

  useEffect(() => {
    if (phase !== "connected") return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [phase]);

  const controls = useMemo(
    () => ({
      accept: () => void accept(),
      decline,
      hangup,
      toggleMic: () => {
        const next = !micMuted;
        setMicMuted(next);
        setMicEnabled(!next);
        socket?.emit("participant_muted", { conversationId: callRef.current?.conversationId, micMuted: next });
      },
      toggleCamera: async () => {
        const next = !cameraOff;
        try {
          await setCameraEnabled(!next);
          setCameraOff(next);
          setLocalStream(callSession.localStream ? new MediaStream(callSession.localStream.getTracks()) : null);
          socket?.emit(next ? "participant_camera_off" : "participant_camera_on", { conversationId: callRef.current?.conversationId });
        } catch (error) {
          toast.show(describeMediaError(error, "video"), "error");
        }
      },
      switchCamera: async () => {
        try {
          if (await switchCameraTrack()) setLocalStream(callSession.localStream ? new MediaStream(callSession.localStream.getTracks()) : null);
        } catch (error) {
          toast.show(describeMediaError(error, "video"), "error");
        }
      },
    }),
    [accept, decline, hangup, micMuted, cameraOff, socket, toast],
  );

  if (!FEATURES.calls || !call) return null;
  return (
    <CallScreen
      call={call}
      phase={phase}
      seconds={seconds}
      localStream={localStream}
      remoteStreams={remoteStreams}
      remoteMedia={remoteMedia}
      names={names}
      micMuted={micMuted}
      cameraOff={cameraOff}
      canSwitchCamera={canSwitchCamera}
      mediaError={mediaError}
      controls={controls}
    />
  );
}
