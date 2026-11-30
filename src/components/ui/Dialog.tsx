"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { IconButton, cn } from "./primitives";

/**
 * Hộp thoại: giữa màn hình trên desktop, trượt từ dưới lên (BottomSheet) trên màn nhỏ.
 * Esc/nhấn nền để đóng, khóa cuộn trang, đưa focus vào hộp thoại.
 */
export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
  size = "md",
  hideClose,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  hideClose?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() => ref.current?.focus());
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-overlay backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        className={cn(
          "relative flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-border bg-surface-elevated shadow-2xl outline-none sm:rounded-3xl",
          size === "sm" && "sm:max-w-sm",
          size === "md" && "sm:max-w-lg",
          size === "lg" && "sm:max-w-2xl",
          size === "xl" && "sm:max-w-4xl",
        )}
      >
        <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-border sm:hidden" aria-hidden="true" />
        {title || !hideClose ? (
          <div className="flex items-center gap-2 border-b border-border px-5 py-3">
            <h2 id={titleId} className="min-w-0 flex-1 truncate text-lg font-bold">
              {title}
            </h2>
            {!hideClose ? <IconButton icon="close" label="Đóng" onClick={onClose} /> : null}
          </div>
        ) : null}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer ? <div className="flex justify-end gap-2 border-t border-border px-5 py-3">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

/** Menu thả xuống đơn giản (ví dụ menu "…" của bài viết). */
export function Menu({
  open,
  onClose,
  items,
  align = "right",
}: {
  open: boolean;
  onClose: () => void;
  items: Array<{ label: string; onSelect: () => void; danger?: boolean; hidden?: boolean }>;
  align?: "left" | "right";
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    setTimeout(() => document.addEventListener("mousedown", onDoc));
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div
      ref={ref}
      role="menu"
      className={cn(
        "absolute top-full z-50 mt-1 min-w-48 overflow-hidden rounded-2xl border border-border bg-surface-elevated py-1 shadow-xl",
        align === "right" ? "right-0" : "left-0",
      )}
    >
      {items
        .filter((item) => !item.hidden)
        .map((item) => (
          <button
            key={item.label}
            role="menuitem"
            type="button"
            className={cn("block w-full px-4 py-2.5 text-left text-sm font-medium hover:bg-surface-secondary", item.danger && "text-danger")}
            onClick={() => {
              onClose();
              item.onSelect();
            }}
          >
            {item.label}
          </button>
        ))}
    </div>
  );
}

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (value: T) => void;
  options: Array<{ value: T; label: string }>;
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex rounded-2xl bg-surface-secondary p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "h-9 flex-1 rounded-xl px-3 text-sm font-semibold transition",
            value === option.value ? "bg-surface text-primary shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
