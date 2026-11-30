"use client";

import { useEffect, useState } from "react";
import { formatDate, formatTime } from "@/shared/format";

/**
 * <time> hiển thị ngày tuyệt đối khi render server (ổn định cho ISR/hydration),
 * rồi đổi sang thời gian tương đối ("5 phút trước") sau khi chạy ở trình duyệt.
 */
export function RelativeTime({ date, className }: { date: string; className?: string }) {
  const [label, setLabel] = useState(() => formatDate(date));
  useEffect(() => {
    setLabel(formatTime(date));
    const id = setInterval(() => setLabel(formatTime(date)), 60_000);
    return () => clearInterval(id);
  }, [date]);
  return (
    <time dateTime={date} title={new Date(date).toLocaleString("vi-VN")} className={className} suppressHydrationWarning>
      {label}
    </time>
  );
}
