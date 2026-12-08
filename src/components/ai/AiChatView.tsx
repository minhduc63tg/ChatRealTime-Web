"use client";

import { useEffect, useRef, useState } from "react";
import { Avatar, Card, IconButton, Spinner, cn } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { useAuth } from "@/components/providers/AuthProvider";
import { errorMessage } from "@/components/providers/ToastProvider";
import { api } from "@/lib/client-api";

type Turn = { role: "user" | "model"; text: string; error?: boolean };

const STARTERS = [
  "ZChat có những tính năng gì?",
  "Làm sao để tạo nhóm chat?",
  "Cách ẩn hồ sơ khỏi Google?",
  "Làm sao để đổi username?",
];

/** Hiển thị **đậm** và danh sách gạch đầu dòng đơn giản trong câu trả lời (không dùng HTML thô). */
export function AiText({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-1.5 text-[15px] leading-relaxed">
      {text.split(/\n{2,}/).map((block, i) => (
        <p key={i} className="whitespace-pre-wrap">
          {block.split(/(\*\*[^*]+\*\*)/g).map((part, j) => (part.startsWith("**") && part.endsWith("**") ? <strong key={j}>{part.slice(2, -2)}</strong> : part.replace(/^\s*[*-]\s+/gm, "• ")))}
        </p>
      ))}
    </div>
  );
}

/** Trợ lý AI hỏi đáp (POST /social/ai/support). Lịch sử lưu ở backend và tải lại khi mở trang. */
export function AiChatView() {
  const { user } = useAuth();
  const [turns, setTurns] = useState<Turn[] | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api
      .aiHistory()
      .then((data: any) => {
        const list = Array.isArray(data) ? data : data?.history || data?.messages || [];
        setTurns(list.map((t: any) => ({ role: t.role === "model" ? "model" : "user", text: String(t.text || "") })).slice(-60));
      })
      .catch(() => setTurns([]));
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns, busy]);

  const ask = async (question: string) => {
    const q = question.trim();
    if (!q || busy) return;
    const history = (turns || []).filter((t) => !t.error).slice(-20).map(({ role, text }) => ({ role, text }));
    setTurns((prev) => [...(prev || []), { role: "user", text: q }]);
    setText("");
    setBusy(true);
    try {
      const res = await api.aiChat(q, history);
      setTurns((prev) => [...(prev || []), { role: "model", text: res.reply || "Xin lỗi, mình chưa có câu trả lời." }]);
    } catch (error) {
      setTurns((prev) => [...(prev || []), { role: "model", text: errorMessage(error, "Trợ lý AI đang bận, thử lại sau nhé."), error: true }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-[calc(100dvh-9rem)] flex-col md:h-[calc(100dvh-3.5rem)]">
      <div className="mb-3 flex items-center gap-3 px-1">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-gradient text-white">
          <Icon name="sparkles" size={22} />
        </span>
        <div>
          <h1 className="text-xl font-extrabold">Trợ lý AI</h1>
          <p className="text-sm text-muted-foreground">Hỏi về cách dùng ZChat. Trong khung chat còn có tóm tắt, gợi ý trả lời và dịch tin nhắn.</p>
        </div>
      </div>
      <Card className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="min-h-0 flex-1 overflow-y-auto p-4" aria-live="polite">
          {turns === null ? (
            <div className="flex justify-center py-10">
              <Spinner size={26} className="text-primary" />
            </div>
          ) : !turns.length ? (
            <div className="flex flex-col items-center gap-4 py-8 text-center">
              <p className="font-semibold">Bạn muốn hỏi gì?</p>
              <div className="flex flex-wrap justify-center gap-2">
                {STARTERS.map((s) => (
                  <button key={s} type="button" onClick={() => void ask(s)} className="rounded-full border border-border px-3 py-1.5 text-sm hover:border-primary hover:text-primary">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <ol className="flex flex-col gap-3">
              {turns.map((t, i) => (
                <li key={i} className={cn("flex items-end gap-2", t.role === "user" ? "flex-row-reverse" : "")}>
                  {t.role === "user" ? (
                    <Avatar src={user?.avatarUrl} name={user?.fullName || "Bạn"} size={30} />
                  ) : (
                    <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                      <Icon name="sparkles" size={16} />
                    </span>
                  )}
                  <div
                    className={cn(
                      "max-w-[82%] rounded-3xl px-4 py-2.5",
                      t.role === "user" ? "bg-accent-gradient text-white" : t.error ? "bg-danger-soft text-danger" : "bg-surface-secondary",
                    )}
                  >
                    {t.role === "model" ? <AiText text={t.text} /> : <p className="text-[15px] whitespace-pre-wrap">{t.text}</p>}
                  </div>
                </li>
              ))}
              {busy ? (
                <li className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Spinner size={16} className="text-primary" /> Trợ lý đang trả lời…
                </li>
              ) : null}
            </ol>
          )}
          <div ref={endRef} />
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void ask(text);
          }}
          className="flex items-end gap-2 border-t border-border p-3"
        >
          <label htmlFor="ai-input" className="sr-only">
            Câu hỏi cho trợ lý AI
          </label>
          <textarea
            id="ai-input"
            rows={1}
            value={text}
            maxLength={2000}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void ask(text);
              }
            }}
            placeholder="Nhập câu hỏi…"
            className="max-h-32 min-h-11 flex-1 resize-none rounded-3xl bg-surface-secondary px-4 py-3 text-[15px] outline-none focus:ring-2 focus:ring-primary/30"
          />
          <IconButton icon="send" label="Gửi câu hỏi" type="submit" variant="solid" disabled={!text.trim() || busy} />
        </form>
      </Card>
    </div>
  );
}
