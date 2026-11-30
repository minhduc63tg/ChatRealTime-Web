import Link from "next/link";
import { Icon } from "./Icon";
import { cn } from "./primitives";

/** Phân trang bằng URL `?page=` (crawl được), không chỉ cuộn vô hạn. */
export function Pagination({ basePath, page, totalPages, query = {} }: { basePath: string; page: number; totalPages: number; query?: Record<string, string> }) {
  if (totalPages <= 1) return null;
  const href = (p: number) => {
    const qs = new URLSearchParams({ ...query, ...(p > 1 ? { page: String(p) } : {}) }).toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
  const pages: number[] = [];
  for (let p = Math.max(1, page - 2); p <= Math.min(totalPages, page + 2); p++) pages.push(p);
  const item = "flex h-10 min-w-10 items-center justify-center rounded-xl px-3 text-sm font-semibold";
  return (
    <nav aria-label="Phân trang" className="mt-6 flex items-center justify-center gap-1">
      {page > 1 ? (
        <Link href={href(page - 1)} rel="prev" className={cn(item, "hover:bg-surface-secondary")} aria-label="Trang trước">
          <Icon name="back" size={18} />
        </Link>
      ) : null}
      {pages.map((p) => (
        <Link
          key={p}
          href={href(p)}
          aria-current={p === page ? "page" : undefined}
          className={cn(item, p === page ? "bg-primary text-primary-foreground" : "hover:bg-surface-secondary")}
        >
          {p}
        </Link>
      ))}
      {page < totalPages ? (
        <Link href={href(page + 1)} rel="next" className={cn(item, "hover:bg-surface-secondary")} aria-label="Trang sau">
          <Icon name="forward" size={18} />
        </Link>
      ) : null}
    </nav>
  );
}
