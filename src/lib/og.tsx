import "server-only";
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const OG_SIZE = { width: 1200, height: 630 };

const fontDir = join(process.cwd(), "node_modules/@fontsource/be-vietnam-pro/files");
let fontsPromise: Promise<any[]> | null = null;
/** Be Vietnam Pro (latin + vietnamese) để chữ có dấu hiển thị đúng trong ảnh OG. */
function loadFonts() {
  fontsPromise ||= Promise.all(
    [
      ["latin", 400],
      ["vietnamese", 400],
      ["latin", 700],
      ["vietnamese", 700],
    ].map(async ([subset, weight]) => ({
      name: "Be Vietnam Pro",
      data: await readFile(join(fontDir, `be-vietnam-pro-${subset}-${weight}-normal.woff`)),
      weight: weight as 400 | 700,
      style: "normal" as const,
    })),
  );
  return fontsPromise;
}

/** Ảnh có thể tải được (Satori cần data URL hoặc URL tuyệt đối truy cập được). */
async function toDataUrl(url?: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") || "image/png";
    if (!/^image\/(png|jpe?g|gif|webp)/.test(type)) return null;
    const buffer = Buffer.from(await res.arrayBuffer());
    return `data:${type};base64,${buffer.toString("base64")}`;
  } catch {
    return null;
  }
}

/** Khung ảnh OG chung: nền gradient tím, avatar, tên, trích nội dung. */
export async function renderOgCard(opts: { title: string; subtitle?: string; body?: string; avatarUrl?: string | null; initials?: string; badge?: string }) {
  const [fonts, avatar] = await Promise.all([loadFonts(), toDataUrl(opts.avatarUrl)]);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 64,
          background: "linear-gradient(135deg, #7c3aed 0%, #a21caf 60%, #c026d3 100%)",
          color: "white",
          fontFamily: "Be Vietnam Pro",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 20,
              background: "rgba(255,255,255,0.18)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 38,
              fontWeight: 700,
            }}
          >
            Z
          </div>
          <div style={{ fontSize: 36, fontWeight: 700 }}>ZChat</div>
          {opts.badge ? (
            <div style={{ marginLeft: "auto", fontSize: 26, padding: "8px 20px", borderRadius: 999, background: "rgba(255,255,255,0.18)" }}>{opts.badge}</div>
          ) : null}
        </div>

        {opts.body ? (
          <div style={{ fontSize: 46, lineHeight: 1.35, fontWeight: 700, display: "flex", maxHeight: 320, overflow: "hidden" }}>
            {opts.body.length > 180 ? `${opts.body.slice(0, 177)}…` : opts.body}
          </div>
        ) : null}

        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} width={104} height={104} style={{ borderRadius: 999, border: "4px solid rgba(255,255,255,0.6)", objectFit: "cover" }} alt="" />
          ) : (
            <div
              style={{
                width: 104,
                height: 104,
                borderRadius: 999,
                background: "rgba(255,255,255,0.22)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 44,
                fontWeight: 700,
              }}
            >
              {opts.initials || "Z"}
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: opts.body ? 40 : 64, fontWeight: 700 }}>{opts.title}</div>
            {opts.subtitle ? <div style={{ fontSize: 30, opacity: 0.85 }}>{opts.subtitle}</div> : null}
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts },
  );
}
