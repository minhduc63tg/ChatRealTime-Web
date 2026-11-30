/**
 * Component giao diện dùng chung, port từ mobile (ChatRealTime-V2/src/components/common/*)
 * sang HTML/Tailwind. Không dùng hook → dùng được trong cả Server và Client Component.
 */
import Image from "next/image";
import type { ButtonHTMLAttributes, HTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";
import { forwardRef } from "react";
import { Icon, type IconName } from "./Icon";
import { getInitials } from "@/shared/format";

export const cn = (...classes: Array<string | false | null | undefined>) => classes.filter(Boolean).join(" ");

// ── Button ──────────────────────────────────────────────────────────
type ButtonVariant = "primary" | "secondary" | "soft" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

const BUTTON_VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-accent-gradient text-primary-foreground shadow-sm shadow-primary/20 hover:brightness-110",
  secondary: "bg-surface text-foreground border border-border hover:bg-surface-secondary",
  soft: "bg-primary-soft text-primary hover:brightness-95 dark:hover:brightness-125",
  ghost: "bg-transparent text-primary hover:bg-primary-soft",
  danger: "bg-danger text-white hover:brightness-110",
};
const BUTTON_SIZE: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-sm gap-1.5 rounded-xl",
  md: "h-11 px-4 text-[15px] gap-2 rounded-2xl",
  lg: "h-13 px-6 text-base gap-2 rounded-2xl",
};

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: IconName;
  rightIcon?: IconName;
  fullWidth?: boolean;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading, leftIcon, rightIcon, fullWidth, className, children, disabled, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex items-center justify-center font-semibold transition select-none",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        "disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98]",
        BUTTON_VARIANT[variant],
        BUTTON_SIZE[size],
        fullWidth && "w-full",
        className,
      )}
      {...rest}
    >
      {loading ? <Spinner size={16} /> : leftIcon ? <Icon name={leftIcon} size={size === "sm" ? 16 : 18} /> : null}
      {children}
      {rightIcon && !loading ? <Icon name={rightIcon} size={size === "sm" ? 16 : 18} /> : null}
    </button>
  );
});

export function Spinner({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <span
      role="status"
      aria-label="Đang tải"
      className={cn("inline-block animate-spin rounded-full border-2 border-current border-r-transparent", className)}
      style={{ width: size, height: size }}
    />
  );
}

// ── IconButton ──────────────────────────────────────────────────────
export const IconButton = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string; active?: boolean; size?: number; variant?: "ghost" | "soft" | "solid" | "danger" }
>(function IconButton({ icon, label, active, size = 20, variant = "ghost", className, type = "button", ...rest }, ref) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full transition",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50",
        variant === "ghost" && "text-foreground hover:bg-surface-secondary",
        variant === "soft" && "bg-primary-soft text-primary hover:brightness-95",
        variant === "solid" && "bg-accent-gradient text-white hover:brightness-110",
        variant === "danger" && "bg-danger text-white hover:brightness-110",
        className,
      )}
      style={{ width: size + 20, height: size + 20 }}
      {...rest}
    >
      <Icon name={icon} size={size} active={active} />
    </button>
  );
});

// ── Input / Textarea ────────────────────────────────────────────────
type FieldProps = { label?: string; error?: string | null; hint?: string; leftIcon?: IconName; right?: ReactNode };

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & FieldProps>(function Input(
  { label, error, hint, leftIcon, right, className, id, ...rest },
  ref,
) {
  const inputId = id || (rest.name ? `f-${rest.name}` : undefined);
  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label htmlFor={inputId} className="text-sm font-semibold text-foreground">
          {label}
        </label>
      ) : null}
      <div
        className={cn(
          "flex h-12 items-center gap-2 rounded-2xl border bg-input px-3.5 transition focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20",
          error ? "border-danger" : "border-transparent",
        )}
      >
        {leftIcon ? <Icon name={leftIcon} size={18} className="text-muted-foreground" /> : null}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error && inputId ? `${inputId}-err` : undefined}
          className={cn("h-full min-w-0 flex-1 bg-transparent text-[15px] text-foreground outline-none placeholder:text-muted-foreground", className)}
          {...rest}
        />
        {right}
      </div>
      {error ? (
        <p id={inputId ? `${inputId}-err` : undefined} className="text-xs font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string }>(function Textarea(
  { label, className, id, ...rest },
  ref,
) {
  const inputId = id || (rest.name ? `f-${rest.name}` : undefined);
  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label htmlFor={inputId} className="text-sm font-semibold">
          {label}
        </label>
      ) : null}
      <textarea
        ref={ref}
        id={inputId}
        className={cn(
          "min-h-24 w-full resize-y rounded-2xl border border-transparent bg-input px-3.5 py-3 text-[15px] outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20",
          className,
        )}
        {...rest}
      />
    </div>
  );
});

// ── Card ────────────────────────────────────────────────────────────
export function Card({ className, as: Tag = "div", ...rest }: HTMLAttributes<HTMLElement> & { as?: "div" | "section" | "article" | "aside" }) {
  return <Tag className={cn("rounded-3xl border border-border bg-surface", className)} {...rest} />;
}

// ── Avatar ──────────────────────────────────────────────────────────
const AVATAR_TONES = ["from-violet-500 to-fuchsia-500", "from-indigo-500 to-violet-500", "from-fuchsia-500 to-pink-500", "from-purple-500 to-indigo-500"];

export function Avatar({
  src,
  name,
  size = 40,
  online,
  className,
  priority,
}: {
  src?: string | null;
  name: string;
  size?: number;
  online?: boolean;
  className?: string;
  priority?: boolean;
}) {
  const tone = AVATAR_TONES[Math.abs([...String(name || "U")].reduce((a, c) => a + c.charCodeAt(0), 0)) % AVATAR_TONES.length];
  return (
    <span className={cn("relative inline-flex shrink-0", className)} style={{ width: size, height: size }}>
      {src ? (
        <Image
          src={src}
          alt={`Ảnh đại diện của ${name}`}
          width={size}
          height={size}
          priority={priority}
          className="h-full w-full rounded-full bg-surface-secondary object-cover"
        />
      ) : (
        <span
          aria-hidden="true"
          className={cn("flex h-full w-full items-center justify-center rounded-full bg-gradient-to-br font-bold text-white", tone)}
          style={{ fontSize: Math.max(11, size * 0.38) }}
        >
          {getInitials(name)}
        </span>
      )}
      {online ? (
        <span
          aria-label="Đang hoạt động"
          className="absolute right-0 bottom-0 rounded-full border-2 border-surface bg-success"
          style={{ width: Math.max(10, size * 0.28), height: Math.max(10, size * 0.28) }}
        />
      ) : null}
    </span>
  );
}

// ── Badge / Chip ────────────────────────────────────────────────────
export function Badge({ count, className, max = 99 }: { count: number; className?: string; max?: number }) {
  if (!count) return null;
  return (
    <span
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1.5 text-[11px] leading-none font-bold text-white",
        className,
      )}
    >
      <span className="sr-only">, </span>
      {count > max ? `${max}+` : count}
      <span className="sr-only"> chưa đọc</span>
    </span>
  );
}

export function Chip({ children, active, className, icon }: { children: ReactNode; active?: boolean; className?: string; icon?: IconName }) {
  return (
    <span
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-semibold whitespace-nowrap transition",
        active ? "bg-primary text-primary-foreground" : "bg-surface-secondary text-foreground hover:bg-primary-soft",
        className,
      )}
    >
      {icon ? <Icon name={icon} size={15} /> : null}
      {children}
    </span>
  );
}

// ── Skeleton / EmptyState / Divider ─────────────────────────────────
export function Skeleton({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <span aria-hidden="true" className={cn("block rounded-xl bg-surface-secondary [animation:skeleton-pulse_1.4s_ease-in-out_infinite]", className)} style={style} />;
}

export function PostSkeleton() {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-3">
        <Skeleton className="h-10 w-10 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3.5 w-40" />
          <Skeleton className="h-3 w-24" />
        </div>
      </div>
      <Skeleton className="mt-4 h-3.5 w-full" />
      <Skeleton className="mt-2 h-3.5 w-4/5" />
      <Skeleton className="mt-4 h-56 w-full rounded-2xl" />
    </Card>
  );
}

export function EmptyState({ icon = "info", title, description, action }: { icon?: IconName; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-soft text-primary">
        <Icon name={icon} size={30} />
      </span>
      <p className="text-base font-bold">{title}</p>
      {description ? <p className="max-w-sm text-sm text-muted-foreground">{description}</p> : null}
      {action}
    </div>
  );
}

export function Divider({ className }: { className?: string }) {
  return <hr className={cn("border-border", className)} />;
}

// ── Switch ──────────────────────────────────────────────────────────
export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <label className={cn("flex cursor-pointer items-center justify-between gap-4 py-3", disabled && "cursor-not-allowed opacity-60")}>
      <span className="min-w-0">
        <span className="block text-[15px] font-semibold">{label}</span>
        {description ? <span className="mt-0.5 block text-sm text-muted-foreground">{description}</span> : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-7 w-12 shrink-0 rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          checked ? "bg-primary" : "bg-border",
        )}
      >
        <span className={cn("absolute top-1 left-1 h-5 w-5 rounded-full bg-white shadow transition", checked && "translate-x-5")} />
      </button>
    </label>
  );
}
