"use client";

import { useState } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { Button, Spinner } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { errorMessage } from "@/components/providers/ToastProvider";
import { api } from "@/lib/client-api";
import type { Message } from "@/shared/types";
import { messagePreview } from "./ChatProvider";
import { AiText } from "@/components/ai/AiChatView";

/** Tin dạng {sender, content} gửi cho AI (bỏ tin thu hồi/không có nội dung). */
export function toAiMessages(messages: Message[], viewerId: number | undefined, limit: number) {
  return messages
    .filter((m) => !m.isRecalled)
    .slice(-limit)
    .map((m) => ({
      sender: m.senderId === viewerId ? "Tôi" : m.senderName || "Người dùng",
      content: m.type === "text" || m.type === "link" ? m.content : messagePreview(m),
      timestamp: m.createdAt,
    }))
    .filter((m) => m.content.trim());
}

/** Tóm tắt cuộc trò chuyện và gợi ý trả lời nhanh (Gemini qua backend). */
export function AiTools({
  open,
  onClose,
  messages,
  viewerId,
  viewerName,
  onPickReply,
}: {
  open: boolean;
  onClose: () => void;
  messages: Message[];
  viewerId?: number;
  viewerName: string;
  onPickReply: (text: string) => void;
}) {
  const [summary, setSummary] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[] | null>(null);
  const [busy, setBusy] = useState<"summary" | "suggest" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (kind: "summary" | "suggest") => {
    const input = toAiMessages(messages, viewerId, kind === "summary" ? 60 : 15);
    if (!input.length) return setError("Chưa có tin nhắn văn bản nào để AI xử lý.");
    setBusy(kind);
    setError(null);
    try {
      if (kind === "summary") setSummary((await api.summarize(input)).summary);
      else setSuggestions((await api.suggestReplies(input, viewerName)).suggestions || []);
    } catch (e) {
      setError(errorMessage(e, "AI đang bận, thử lại sau."));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title="Trợ lý AI cho cuộc trò chuyện">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          <Button variant="soft" leftIcon="document" loading={busy === "summary"} onClick={() => void run("summary")}>
            Tóm tắt 60 tin gần nhất
          </Button>
          <Button variant="soft" leftIcon="sparkles" loading={busy === "suggest"} onClick={() => void run("suggest")}>
            Gợi ý trả lời
          </Button>
        </div>
        {error ? (
          <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
            {error}
          </p>
        ) : null}
        {busy ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Spinner size={16} className="text-primary" /> AI đang xử lý…
          </p>
        ) : null}
        {summary ? (
          <section aria-labelledby="ai-summary">
            <h3 id="ai-summary" className="mb-1 flex items-center gap-1.5 font-bold">
              <Icon name="document" size={16} className="text-primary" /> Tóm tắt
            </h3>
            <div className="rounded-2xl bg-surface-secondary px-4 py-3 text-sm">
              <AiText text={summary} />
            </div>
          </section>
        ) : null}
        {suggestions ? (
          <section aria-labelledby="ai-suggest">
            <h3 id="ai-suggest" className="mb-1 flex items-center gap-1.5 font-bold">
              <Icon name="sparkles" size={16} className="text-primary" /> Gợi ý (bấm để chèn vào ô soạn tin)
            </h3>
            {suggestions.length ? (
              <ul className="flex flex-col gap-2">
                {suggestions.map((s, i) => (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={() => {
                        onPickReply(s);
                        onClose();
                      }}
                      className="w-full rounded-2xl border border-border px-4 py-2.5 text-left text-sm hover:border-primary hover:bg-primary-soft"
                    >
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">AI chưa có gợi ý phù hợp.</p>
            )}
          </section>
        ) : null}
      </div>
    </Dialog>
  );
}
