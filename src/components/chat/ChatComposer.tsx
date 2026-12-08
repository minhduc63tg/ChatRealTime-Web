"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { IconButton, Spinner } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { errorMessage, useToast } from "@/components/providers/ToastProvider";
import { useSocket } from "@/components/providers/SocketProvider";
import { api } from "@/lib/client-api";
import { checkUploadSize, fileToBase64 } from "@/shared/upload-limits";
import type { Message } from "@/shared/types";

const QUICK_EMOJI = ["😀", "😂", "😍", "🥰", "😎", "😢", "😡", "👍", "🙏", "🎉", "❤️", "🔥"];

/** Ô soạn tin: Enter gửi, Shift+Enter xuống dòng, đính kèm ảnh/video/tệp, trả lời, báo "đang soạn". */
export function ChatComposer({
  conversationId,
  replyTo,
  onCancelReply,
  onSent,
  disabledReason,
  viewerId,
  inject,
}: {
  conversationId: string;
  replyTo: Message | null;
  onCancelReply: () => void;
  onSent: (m: Message) => void;
  disabledReason?: string | null;
  viewerId?: number;
  /** Chèn nội dung từ ngoài (gợi ý trả lời của AI); đổi `nonce` để chèn lại cùng nội dung. */
  inject?: { text: string; nonce: number } | null;
}) {
  const toast = useToast();
  const { socket } = useSocket();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [emoji, setEmoji] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const typingRef = useRef<{ sent: number; timer?: ReturnType<typeof setTimeout> }>({ sent: 0 });

  useEffect(() => {
    if (replyTo) inputRef.current?.focus();
  }, [replyTo]);

  useEffect(() => {
    if (!inject) return;
    setText(inject.text);
    inputRef.current?.focus();
  }, [inject]);

  const setTyping = useCallback(
    function update(isTyping: boolean) {
      if (!socket) return;
      const state = typingRef.current;
      clearTimeout(state.timer);
      if (isTyping) {
        const now = Date.now();
        if (now - state.sent > 2500) {
          socket.emit("message:typing", { conversationId, isTyping: true });
          state.sent = now;
        }
        state.timer = setTimeout(() => update(false), 3000);
      } else if (state.sent) {
        socket.emit("message:typing", { conversationId, isTyping: false });
        state.sent = 0;
      }
    },
    [socket, conversationId],
  );

  useEffect(() => () => setTyping(false), [setTyping]);

  const send = async () => {
    const value = text.trim();
    if (!value || busy) return;
    setBusy(true);
    setTyping(false);
    try {
      const m = await api.sendMessage(conversationId, { type: "text", text: value, replyToId: replyTo?.id }, viewerId);
      setText("");
      onCancelReply();
      onSent(m);
    } catch (error) {
      toast.show(errorMessage(error), "error");
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  };

  const sendFile = async (file: File | undefined) => {
    if (!file) return;
    const kind = file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : "file";
    const sizeError = checkUploadSize(file, kind === "file" ? "file" : "image");
    if (sizeError) return toast.show(sizeError, "error");
    setBusy(true);
    try {
      const uploaded = await api.uploadChatFile(conversationId, { fileName: file.name, contentType: file.type || "application/octet-stream", base64Data: await fileToBase64(file) });
      const m = await api.sendMessage(
        conversationId,
        { type: kind, mediaUrl: uploaded.fileUrl, fileName: uploaded.fileName || file.name, fileSize: uploaded.size || file.size, mimeType: file.type, text: text.trim() || undefined, replyToId: replyTo?.id },
        viewerId,
      );
      setText("");
      onCancelReply();
      onSent(m);
    } catch (error) {
      toast.show(errorMessage(error), "error");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  if (disabledReason) {
    return <p className="border-t border-border bg-surface px-4 py-4 text-center text-sm text-muted-foreground">{disabledReason}</p>;
  }

  return (
    <div className="border-t border-border bg-surface px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      {replyTo ? (
        <div className="mb-2 flex items-center gap-2 rounded-2xl bg-surface-secondary px-3 py-2">
          <Icon name="reply" size={16} className="text-primary" />
          <span className="min-w-0 flex-1 text-xs">
            Trả lời <strong>{replyTo.senderName}</strong>
            <span className="line-clamp-1 block text-muted-foreground">{replyTo.content || "Tệp đính kèm"}</span>
          </span>
          <IconButton icon="close" label="Hủy trả lời" size={16} onClick={onCancelReply} />
        </div>
      ) : null}
      {emoji ? (
        <div className="mb-2 flex flex-wrap gap-1" role="toolbar" aria-label="Chèn biểu tượng cảm xúc">
          {QUICK_EMOJI.map((e) => (
            <button key={e} type="button" onClick={() => setText((t) => t + e)} className="h-9 w-9 rounded-xl text-xl hover:bg-surface-secondary" aria-label={`Chèn ${e}`}>
              {e}
            </button>
          ))}
        </div>
      ) : null}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
        className="flex items-end gap-1"
      >
        <input ref={fileRef} type="file" hidden onChange={(e) => void sendFile(e.target.files?.[0])} />
        <IconButton icon="attach" label="Đính kèm ảnh, video hoặc tệp" onClick={() => fileRef.current?.click()} disabled={busy} />
        <IconButton icon="emoji" label="Biểu tượng cảm xúc" onClick={() => setEmoji((v) => !v)} active={emoji} />
        <label htmlFor="chat-input" className="sr-only">
          Nhập tin nhắn
        </label>
        <textarea
          id="chat-input"
          ref={inputRef}
          rows={1}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setTyping(Boolean(e.target.value));
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void send();
            }
          }}
          placeholder="Aa"
          className="max-h-36 min-h-10 flex-1 resize-none rounded-3xl bg-surface-secondary px-4 py-2.5 text-[15px] outline-none focus:ring-2 focus:ring-primary/30"
          style={{ height: Math.min(144, 40 + (text.split("\n").length - 1) * 22) }}
        />
        {busy ? (
          <span className="flex h-10 w-10 items-center justify-center text-primary">
            <Spinner size={18} />
          </span>
        ) : (
          <IconButton icon="send" label="Gửi" type="submit" variant={text.trim() ? "solid" : "ghost"} disabled={!text.trim()} />
        )}
      </form>
    </div>
  );
}
