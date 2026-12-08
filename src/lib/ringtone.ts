"use client";

/**
 * Nhạc chuông/tiếng chờ tạo bằng Web Audio (không cần file âm thanh).
 * - "incoming": hai nốt lặp, cho cuộc gọi đến.
 * - "outgoing": tiếng "tút… tút" khi đang chờ bên kia nghe máy.
 * Trình duyệt có thể chặn âm thanh khi người dùng chưa tương tác với trang — khi đó im lặng, không lỗi.
 */
let context: AudioContext | null = null;
let timer: ReturnType<typeof setInterval> | null = null;

function beep(ctx: AudioContext, frequency: number, start: number, duration: number, volume = 0.12) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.02);
  gain.gain.linearRampToValueAtTime(0, start + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

export function startRingtone(kind: "incoming" | "outgoing") {
  stopRingtone();
  try {
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    context = context || new AudioCtor();
    void context.resume().catch(() => undefined);
  } catch {
    return;
  }
  const play = () => {
    if (!context) return;
    const t = context.currentTime;
    if (kind === "incoming") {
      beep(context, 880, t, 0.25);
      beep(context, 660, t + 0.3, 0.25);
      beep(context, 880, t + 0.6, 0.25);
      beep(context, 660, t + 0.9, 0.25);
    } else {
      beep(context, 440, t, 1, 0.06);
    }
  };
  play();
  timer = setInterval(play, kind === "incoming" ? 2500 : 3000);
}

export function stopRingtone() {
  if (timer) clearInterval(timer);
  timer = null;
}
