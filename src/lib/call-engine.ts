"use client";

/**
 * Engine WebRTC cho trình duyệt — port từ mobile (ChatRealTime-V2/src/lib/call-webrtc.ts).
 * Giữ nguyên sự kiện signaling (call:offer / call:answer / call:ice-candidate…) và quy ước mesh
 * (id nhỏ hơn gửi offer) để gọi chéo web ↔ mobile. Phiên gọi là singleton, sống ngoài vòng đời React.
 */
import type { Socket } from "socket.io-client";

export type CallType = "voice" | "video";
export type RemoteStreamEntry = { userId: number; stream: MediaStream };

/** Tối đa người trong cuộc gọi nhóm full-mesh (đồng bộ mobile GROUP_CALL_MAX_PARTICIPANTS). */
export const GROUP_CALL_MAX_PARTICIPANTS = 6;

function parseIceServers(): RTCIceServer[] {
  const raw = String(process.env.NEXT_PUBLIC_ICE_SERVERS || "").trim();
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    console.warn("NEXT_PUBLIC_ICE_SERVERS không phải JSON hợp lệ — bỏ qua TURN.");
    return [];
  }
}

/** Khớp RTC_CONFIG của mobile: STUN Google + TURN từ env (nếu có). */
export const RTC_CONFIG: RTCConfiguration = {
  iceCandidatePoolSize: 10,
  bundlePolicy: "max-bundle",
  rtcpMuxPolicy: "require",
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }, ...parseIceServers()],
};

type EngineContext = {
  socket: Socket | null;
  conversationId: string | null;
  callType: CallType;
  isAnswered: () => boolean;
  onRemoteStreamsChanged: (streams: RemoteStreamEntry[]) => void;
  onPeerJoined: (userId: number) => void;
  onPeerLeft: (userId: number) => void;
  onConnectionStateChange: (state: "connecting" | "connected") => void;
};

const ctx: EngineContext = {
  socket: null,
  conversationId: null,
  callType: "video",
  isAnswered: () => false,
  onRemoteStreamsChanged: () => undefined,
  onPeerJoined: () => undefined,
  onPeerLeft: () => undefined,
  onConnectionStateChange: () => undefined,
};

type Peer = RTCPeerConnection & { _remote?: MediaStream };

export const callSession = {
  peers: new Map<number, Peer>(),
  pendingCandidates: new Map<number, RTCIceCandidateInit[]>(),
  localStream: null as MediaStream | null,
  /** deviceId camera đang dùng (để đổi camera trước/sau, webcam ngoài). */
  videoDeviceId: null as string | null,
};

const negotiationLocks = new Set<number>();

export function configureCallEngine(partial: Partial<EngineContext>) {
  Object.assign(ctx, partial);
}

function notifyRemoteStreams() {
  const entries: RemoteStreamEntry[] = [];
  for (const [userId, pc] of callSession.peers.entries()) {
    if (pc._remote) entries.push({ userId, stream: pc._remote });
  }
  ctx.onRemoteStreamsChanged(entries);
}

/** Lỗi quyền/thiết bị → thông báo tiếng Việt dễ hiểu. */
export function describeMediaError(error: unknown, callType: CallType): string {
  const name = (error as { name?: string })?.name || "";
  if (typeof window !== "undefined" && !window.isSecureContext) {
    return "Trình duyệt chỉ cho dùng micro/camera trên HTTPS hoặc localhost.";
  }
  if (name === "NotAllowedError" || name === "SecurityError") {
    return `Bạn đã chặn quyền ${callType === "video" ? "micro/camera" : "micro"}. Bấm biểu tượng ổ khóa cạnh thanh địa chỉ → cho phép, rồi thử lại.`;
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") return "Không tìm thấy micro trên thiết bị này.";
  if (name === "NotReadableError" || name === "AbortError") return "Micro/camera đang bị ứng dụng khác sử dụng.";
  return "Không truy cập được micro/camera.";
}

export async function ensureLocalStream(callType: CallType): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw Object.assign(new Error("unsupported"), { name: "SecurityError" });
  }
  const existing = callSession.localStream;
  if (existing) return existing;
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
      video: callType === "video" ? { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" } : false,
    });
  } catch (error) {
    if (callType !== "video") throw error;
    // Không có/không được dùng camera → vẫn tham gia bằng giọng nói.
    stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
  }
  callSession.videoDeviceId = stream.getVideoTracks()[0]?.getSettings().deviceId || null;
  callSession.localStream = stream;
  return stream;
}

export async function buildPeerConnection(targetUserId: number, callType: CallType, conversationId: string): Promise<Peer | null> {
  const socket = ctx.socket;
  if (!socket || !conversationId || targetUserId <= 0) return null;
  const existing = callSession.peers.get(targetUserId);
  if (existing && existing.signalingState !== "closed") return existing;

  const pc = new RTCPeerConnection(RTC_CONFIG) as Peer;
  const localStream = await ensureLocalStream(callType);
  localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));

  pc.addEventListener("track", (event) => {
    const [stream] = event.streams;
    pc._remote = stream || pc._remote || new MediaStream([event.track]);
    if (!stream && pc._remote && !pc._remote.getTracks().includes(event.track)) pc._remote.addTrack(event.track);
    ctx.onPeerJoined(targetUserId);
    notifyRemoteStreams();
  });

  pc.addEventListener("icecandidate", (event) => {
    if (!event.candidate) return;
    socket.emit("call:ice-candidate", {
      targetUserId,
      conversationId,
      candidate: { candidate: event.candidate.candidate, sdpMid: event.candidate.sdpMid, sdpMLineIndex: event.candidate.sdpMLineIndex },
    });
  });

  pc.addEventListener("iceconnectionstatechange", () => {
    const state = pc.iceConnectionState;
    if (state === "failed" || state === "disconnected") {
      if (ctx.isAnswered()) ctx.onConnectionStateChange("connecting");
      if (state === "failed") {
        try {
          pc.restartIce();
        } catch {
          /* trình duyệt cũ */
        }
        void renegotiatePeer(targetUserId);
      }
    } else if (state === "connected" || state === "completed") {
      if (ctx.isAnswered()) ctx.onConnectionStateChange("connected");
    }
  });

  callSession.peers.set(targetUserId, pc);
  return pc;
}

export async function createOffer(targetUserId: number) {
  const pc = callSession.peers.get(targetUserId);
  if (!pc) return null;
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  return { type: offer.type, sdp: offer.sdp || "" };
}

export async function createAnswer(targetUserId: number) {
  const pc = callSession.peers.get(targetUserId);
  if (!pc) return null;
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);
  return { type: answer.type, sdp: answer.sdp || "" };
}

export async function renegotiatePeer(targetUserId: number) {
  const socket = ctx.socket;
  const pc = callSession.peers.get(targetUserId);
  const conversationId = ctx.conversationId;
  if (!socket || !pc || !conversationId || negotiationLocks.has(targetUserId)) return;
  negotiationLocks.add(targetUserId);
  try {
    const offer = await pc.createOffer({ iceRestart: pc.iceConnectionState === "failed" });
    await pc.setLocalDescription(offer);
    socket.emit("call:offer", {
      targetUserId,
      conversationId,
      callType: ctx.callType,
      offer: { type: offer.type, sdp: offer.sdp },
      platform: "web",
      renegotiate: true,
    });
  } catch {
    /* thử lại ở lần ICE fail kế tiếp */
  } finally {
    negotiationLocks.delete(targetUserId);
  }
}

export async function applyRemoteDescription(targetUserId: number, description: RTCSessionDescriptionInit) {
  const pc = callSession.peers.get(targetUserId);
  if (!pc) return;
  await pc.setRemoteDescription(description);
  await flushPendingCandidates(targetUserId);
}

export async function addRemoteCandidate(fromUserId: number, candidate: RTCIceCandidateInit) {
  const pc = callSession.peers.get(fromUserId);
  if (!candidate) return;
  // Chưa có peer hoặc chưa có remote description (candidate đến trước offer/answer) → xếp hàng.
  if (!pc || !pc.remoteDescription) {
    const pending = callSession.pendingCandidates.get(fromUserId) || [];
    pending.push(candidate);
    callSession.pendingCandidates.set(fromUserId, pending);
    return;
  }
  try {
    await pc.addIceCandidate(candidate);
  } catch {
    /* candidate cũ */
  }
}

async function flushPendingCandidates(targetUserId: number) {
  const pc = callSession.peers.get(targetUserId);
  if (!pc) return;
  const pending = callSession.pendingCandidates.get(targetUserId) || [];
  callSession.pendingCandidates.delete(targetUserId);
  for (const candidate of pending) {
    try {
      await pc.addIceCandidate(candidate);
    } catch {
      /* candidate cũ */
    }
  }
}

export function closePeer(userId: number) {
  const pc = callSession.peers.get(userId);
  if (pc) {
    try {
      pc.close();
    } catch {
      /* đã đóng */
    }
    callSession.peers.delete(userId);
  }
  callSession.pendingCandidates.delete(userId);
  ctx.onPeerLeft(userId);
  notifyRemoteStreams();
}

export function setMicEnabled(enabled: boolean) {
  callSession.localStream?.getAudioTracks().forEach((track) => {
    track.enabled = enabled;
  });
}

/** Thay track video ở mọi peer; peer chưa có sender video thì addTrack + renegotiate. */
async function applyVideoTrack(track: MediaStreamTrack) {
  const stream = callSession.localStream;
  if (!stream) return;
  stream.getVideoTracks().forEach((old) => {
    if (old.id !== track.id) {
      old.stop();
      stream.removeTrack(old);
    }
  });
  if (!stream.getVideoTracks().includes(track)) stream.addTrack(track);
  let needsRenegotiation = false;
  for (const pc of callSession.peers.values()) {
    const sender = pc.getSenders().find((s) => s.track?.kind === "video" || (!s.track && pc.getTransceivers().some((t) => t.sender === s && t.receiver.track.kind === "video")));
    if (sender) await sender.replaceTrack(track);
    else {
      pc.addTrack(track, stream);
      needsRenegotiation = true;
    }
  }
  callSession.videoDeviceId = track.getSettings().deviceId || null;
  if (needsRenegotiation) await Promise.all([...callSession.peers.keys()].map((id) => renegotiatePeer(id)));
}

export async function setCameraEnabled(enabled: boolean) {
  const stream = callSession.localStream;
  if (!stream) return;
  const current = stream.getVideoTracks()[0];
  if (!enabled) {
    if (current) current.enabled = false;
    return;
  }
  if (current) {
    current.enabled = true;
    return;
  }
  // Cuộc gọi thoại bật camera lần đầu → xin camera rồi gửi thêm track.
  const video = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  const track = video.getVideoTracks()[0];
  if (track) await applyVideoTrack(track);
}

export async function listCameras() {
  try {
    return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput");
  } catch {
    return [];
  }
}

/** Chuyển sang camera kế tiếp (trước/sau trên điện thoại, webcam ngoài trên máy tính). */
export async function switchCamera() {
  const cameras = await listCameras();
  if (cameras.length < 2) return false;
  const index = cameras.findIndex((c) => c.deviceId === callSession.videoDeviceId);
  const next = cameras[(index + 1) % cameras.length];
  const video = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: next.deviceId } }, audio: false });
  const track = video.getVideoTracks()[0];
  if (track) await applyVideoTrack(track);
  return true;
}

export function resetCallSession() {
  for (const pc of callSession.peers.values()) {
    try {
      pc.close();
    } catch {
      /* đã đóng */
    }
  }
  callSession.peers.clear();
  callSession.pendingCandidates.clear();
  negotiationLocks.clear();
  callSession.localStream?.getTracks().forEach((track) => track.stop());
  callSession.localStream = null;
  callSession.videoDeviceId = null;
  ctx.onRemoteStreamsChanged([]);
}
