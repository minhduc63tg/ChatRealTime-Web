"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/components/ui/primitives";

type ToastKind = "success" | "error" | "info";
type ToastItem = { id: number; kind: ToastKind; message: string };
type Ctx = { show: (message: string, kind?: ToastKind) => void };

const ToastContext = createContext<Ctx>({ show: () => undefined });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const show = useCallback((message: string, kind: ToastKind = "info") => {
    const id = Date.now() + Math.random();
    setItems((prev) => [...prev.slice(-2), { id, kind, message }]);
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 3500);
  }, []);

  // Giữ nguyên object context giữa các lần render, để component phụ thuộc `toast` không tải lại mỗi khi có thông báo.
  const value = useMemo(() => ({ show }), [show]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-[100] flex flex-col items-center gap-2 px-4 md:bottom-6">
        {items.map((t) => (
          <div
            key={t.id}
            role={t.kind === "error" ? "alert" : "status"}
            className={cn(
              "pointer-events-auto flex max-w-md items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold shadow-lg",
              t.kind === "error" ? "bg-danger text-white" : t.kind === "success" ? "bg-success text-white" : "bg-foreground text-background",
            )}
          >
            <Icon name={t.kind === "error" ? "alert" : t.kind === "success" ? "checkCircle" : "info"} size={18} />
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

/** Thông báo lỗi từ exception (ApiError hoặc Error). */
export const errorMessage = (error: unknown, fallback = "Đã có lỗi xảy ra") =>
  error instanceof Error && error.message ? error.message : fallback;
