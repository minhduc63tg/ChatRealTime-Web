"use client";

import { useEffect, useRef, useState } from "react";
import { Avatar, Button, cn } from "@/components/ui/primitives";
import { Icon, type IconName } from "@/components/ui/Icon";
import type { RemoteStreamEntry } from "@/lib/call-engine";
import type { CallInfo, CallPhase, RemoteMedia } from "./CallLayer";

type Controls = {
  accept: () => void;
  decline: () => void;
  hangup: () => void;
  toggleMic: () => void;
  toggleCamera: () => void | Promise<void>;
  switchCamera: () => void | Promise<void>;
};

const PHASE_LABEL: Record<CallPhase, string> = {
  idle: "",
  ringing: "Cuộc gọi đến",
  calling: "Đang gọi…",
  connecting: "Đang kết nối…",
  connected: "",
};

const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

/** <video> gắn MediaStream; luồng của chính mình bị tắt tiếng và lật gương. */
function StreamVideo({ stream, muted, mirror, className }: { stream: MediaStream; muted?: boolean; mirror?: boolean; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.srcObject !== stream) el.srcObject = stream;
    void el.play().catch(() => undefined);
  }, [stream]);
  return <video ref={ref} autoPlay playsInline muted={muted} className={cn("h-full w-full object-cover", mirror && "-scale-x-100", className)} />;
}

/** Âm thanh của người khác (cuộc gọi thoại không có <video>). */
function StreamAudio({ stream }: { stream: MediaStream }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.srcObject !== stream) el.srcObject = stream;
    void el.play().catch(() => undefined);
  }, [stream]);
  return <audio ref={ref} autoPlay />;
}

function hasLiveVideo(stream: MediaStream | null | undefined) {
  return Boolean(stream?.getVideoTracks().some((t) => t.readyState === "live" && t.enabled && !t.muted));
}

function ControlButton({ icon, label, onClick, active, danger, big }: { icon: IconName; label: string; onClick: () => void; active?: boolean; danger?: boolean; big?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={cn(
        "flex items-center justify-center rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
        big ? "h-16 w-16" : "h-14 w-14",
        danger ? "bg-red-600 text-white hover:bg-red-500" : active ? "bg-white text-neutral-900" : "bg-white/15 text-white hover:bg-white/25",
      )}
    >
      <Icon name={icon} size={big ? 28 : 24} active />
    </button>
  );
}

export function CallScreen({
  call,
  phase,
  seconds,
  localStream,
  remoteStreams,
  remoteMedia,
  names,
  micMuted,
  cameraOff,
  canSwitchCamera,
  mediaError,
  controls,
}: {
  call: CallInfo;
  phase: CallPhase;
  seconds: number;
  localStream: MediaStream | null;
  remoteStreams: RemoteStreamEntry[];
  remoteMedia: RemoteMedia;
  names: Record<number, string>;
  micMuted: boolean;
  cameraOff: boolean;
  canSwitchCamera: boolean;
  mediaError: string | null;
  controls: Controls;
}) {
  const [, force] = useState(0);
  // Track video bật/tắt không làm React render lại → kiểm tra định kỳ để đổi giữa video và avatar.
  useEffect(() => {
    const t = setInterval(() => force((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && phase === "ringing") controls.decline();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [phase, controls]);

  const status = phase === "connected" ? clock(seconds) : PHASE_LABEL[phase];
  const kind = call.callType === "video" ? "video" : "thoại";

  // ── Cuộc gọi đến ──
  if (phase === "ringing") {
    return (
      <div role="alertdialog" aria-modal="true" aria-labelledby="incoming-title" className="fixed inset-0 z-[150] flex items-end justify-center bg-black/60 p-4 backdrop-blur-sm sm:items-center">
        <div className="w-full max-w-sm overflow-hidden rounded-3xl bg-neutral-900 text-white shadow-2xl">
          <div className="flex flex-col items-center gap-3 bg-gradient-to-b from-violet-700/60 to-neutral-900 px-6 pt-10 pb-6 text-center">
            <span className="relative">
              <span className="absolute inset-0 animate-ping rounded-full bg-violet-400/40" aria-hidden="true" />
              <Avatar src={call.avatarUrl} name={call.title} size={96} className="relative" />
            </span>
            <h2 id="incoming-title" className="mt-2 text-xl font-bold">
              {call.title}
            </h2>
            <p className="text-sm text-white/75">
              {call.mode === "group" ? `${names[call.fromUserId || 0] || "Ai đó"} mời bạn vào cuộc gọi ${kind} nhóm` : `Cuộc gọi ${kind} đến…`}
            </p>
          </div>
          <div className="flex items-center justify-around px-6 pb-8">
            <div className="flex flex-col items-center gap-2">
              <ControlButton icon="callEnd" label="Từ chối" onClick={controls.decline} danger big />
              <span className="text-xs text-white/70">Từ chối</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              {/* Nút đứng yên (dễ bấm), chỉ có vòng sóng lan ra phía sau. */}
              <span className="relative flex">
                <span className="absolute inset-0 animate-ping rounded-full bg-green-500/50" aria-hidden="true" />
                <button
                  type="button"
                  onClick={controls.accept}
                  aria-label="Trả lời"
                  autoFocus
                  className="relative flex h-16 w-16 items-center justify-center rounded-full bg-green-600 text-white hover:bg-green-500"
                >
                  <Icon name={call.callType === "video" ? "video" : "call"} size={28} active />
                </button>
              </span>
              <span className="text-xs text-white/70">Trả lời</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const tiles = remoteStreams.length ? remoteStreams : [];
  const single = tiles.length <= 1;
  const showLocalVideo = !cameraOff && hasLiveVideo(localStream);

  return (
    <div role="dialog" aria-modal="true" aria-label={`Cuộc gọi với ${call.title}`} className="fixed inset-0 z-[150] flex flex-col bg-neutral-950 text-white">
      <header className="flex items-center justify-between px-5 pt-5">
        <div>
          <p className="text-lg font-bold">{call.title}</p>
          <p className="text-sm text-white/70" aria-live="polite">
            {status}
            {call.mode === "group" && phase === "connected" ? ` · ${tiles.length + 1} người` : ""}
          </p>
        </div>
        <span className="rounded-full bg-white/10 px-3 py-1 text-xs">{call.callType === "video" ? "Video" : "Thoại"}</span>
      </header>

      <main className="relative min-h-0 flex-1 p-3 sm:p-5">
        {mediaError ? (
          <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-red-600/20 text-red-400">
              <Icon name="micOff" size={30} />
            </span>
            <p className="max-w-sm text-white/90">{mediaError}</p>
            <Button variant="secondary" onClick={controls.hangup}>
              Đóng
            </Button>
          </div>
        ) : !tiles.length ? (
          // Chưa có ai kết nối: hiện avatar người nhận, camera của mình làm nền (nếu có).
          <div className="relative flex h-full items-center justify-center overflow-hidden rounded-3xl bg-neutral-900">
            {showLocalVideo && localStream ? <StreamVideo stream={localStream} muted mirror className="absolute inset-0 opacity-40" /> : null}
            <div className="relative flex flex-col items-center gap-4">
              <span className="relative">
                {phase === "calling" ? <span className="absolute inset-0 animate-ping rounded-full bg-violet-500/40" aria-hidden="true" /> : null}
                <Avatar src={call.avatarUrl} name={call.title} size={120} className="relative" />
              </span>
              <p className="text-white/80">{PHASE_LABEL[phase] || "Đang chờ…"}</p>
            </div>
          </div>
        ) : (
          <ul className={cn("grid h-full gap-3", single ? "grid-cols-1" : tiles.length <= 4 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-2 sm:grid-cols-3")}>
            {tiles.map(({ userId, stream }) => {
              const media = remoteMedia[userId] || {};
              const name = names[userId] || (single ? call.title : `Người dùng #${userId}`);
              const video = call.callType === "video" && !media.cameraOff && hasLiveVideo(stream);
              return (
                <li key={userId} className="relative overflow-hidden rounded-3xl bg-neutral-900">
                  {video ? (
                    <StreamVideo stream={stream} />
                  ) : (
                    <div className="flex h-full min-h-40 flex-col items-center justify-center gap-3">
                      <Avatar src={single ? call.avatarUrl : null} name={name} size={single ? 120 : 72} />
                      <StreamAudio stream={stream} />
                    </div>
                  )}
                  <span className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-black/50 px-3 py-1 text-sm">
                    {media.micMuted ? <Icon name="micOff" size={14} label="Đã tắt micro" /> : null}
                    {name}
                  </span>
                </li>
              );
            })}
          </ul>
        )}

        {showLocalVideo && localStream && tiles.length ? (
          <div className="absolute right-5 bottom-5 h-36 w-24 overflow-hidden rounded-2xl border-2 border-white/30 bg-neutral-800 shadow-xl sm:right-8 sm:bottom-8 sm:h-40 sm:w-60">
            <StreamVideo stream={localStream} muted mirror />
          </div>
        ) : null}
      </main>

      <footer className="flex items-center justify-center gap-4 px-4 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <ControlButton icon={micMuted ? "micOff" : "mic"} label={micMuted ? "Bật micro" : "Tắt micro"} onClick={controls.toggleMic} active={micMuted} />
        <ControlButton icon={cameraOff ? "videoOff" : "video"} label={cameraOff ? "Bật camera" : "Tắt camera"} onClick={() => void controls.toggleCamera()} active={cameraOff} />
        {canSwitchCamera && !cameraOff ? <ControlButton icon="cameraSwitch" label="Đổi camera" onClick={() => void controls.switchCamera()} /> : null}
        <ControlButton icon="callEnd" label={phase === "calling" ? "Hủy cuộc gọi" : "Kết thúc"} onClick={controls.hangup} danger big />
      </footer>
    </div>
  );
}
