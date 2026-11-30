"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Avatar, Badge, Button, cn } from "@/components/ui/primitives";
import { useAuth } from "@/components/providers/AuthProvider";
import { useSocket } from "@/components/providers/SocketProvider";
import { useTheme, type ThemeMode } from "@/components/providers/ThemeProvider";
import { Menu } from "@/components/ui/Dialog";
import { FEATURES, isRouteReady } from "@/lib/features";

type NavItem = { href: string; label: string; icon: IconName; badge?: "messages" | "notifications"; auth?: boolean; staff?: "admin" | "moderator" };

const NAV: NavItem[] = [
  { href: "/", label: "Trang chủ", icon: "feed" },
  { href: "/explore", label: "Khám phá", icon: "explore" },
  { href: "/messages", label: "Tin nhắn", icon: "chat", badge: "messages", auth: true },
  { href: "/notifications", label: "Thông báo", icon: "bell", badge: "notifications", auth: true },
  { href: "/friends", label: "Bạn bè", icon: "friends", auth: true },
  { href: "/saved", label: "Đã lưu", icon: "bookmark", auth: true },
  { href: "/ai", label: "Trợ lý AI", icon: "sparkles", auth: true },
  { href: "/moderator", label: "Kiểm duyệt", icon: "flag", auth: true, staff: "moderator" },
  { href: "/admin", label: "Quản trị", icon: "admin", auth: true, staff: "admin" },
];

const isActive = (pathname: string, href: string) => (href === "/" ? pathname === "/" || pathname === "/home" : pathname.startsWith(href));

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2 rounded-xl" aria-label="ZChat – Trang chủ">
      <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-accent-gradient text-lg font-extrabold text-white shadow-md shadow-primary/30">Z</span>
      {!compact ? <span className="text-xl font-extrabold tracking-tight text-accent-gradient">ZChat</span> : null}
    </Link>
  );
}

export function useVisibleNav() {
  const { user } = useAuth();
  const role = String(user?.role || "").toLowerCase();
  return NAV.filter((item) => {
    if (!isRouteReady(item.href)) return false;
    if (item.auth && !user) return false;
    if (item.staff === "admin") return role === "admin";
    if (item.staff === "moderator") return role === "moderator" || role === "admin";
    return true;
  });
}

const THEME_OPTIONS: Array<{ value: ThemeMode; label: string; icon: IconName }> = [
  { value: "light", label: "Sáng", icon: "sun" },
  { value: "dark", label: "Tối", icon: "moon" },
  { value: "system", label: "Hệ thống", icon: "phoneTheme" },
];

export function ThemeSwitcher({ compact }: { compact?: boolean }) {
  const { mode, setMode } = useTheme();
  return (
    <div role="radiogroup" aria-label="Giao diện" className={cn("flex rounded-2xl bg-surface-secondary p-1", compact && "w-fit")}>
      {THEME_OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={mode === option.value}
          title={option.label}
          onClick={() => setMode(option.value)}
          className={cn(
            "flex h-8 flex-1 items-center justify-center gap-1 rounded-xl px-2 text-xs font-semibold transition",
            mode === option.value ? "bg-surface text-primary shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Icon name={option.icon} size={15} />
          {!compact ? option.label : <span className="sr-only">{option.label}</span>}
        </button>
      ))}
    </div>
  );
}

/** Thanh điều hướng trái (desktop/tablet). */
export function SideNav() {
  const pathname = usePathname();
  const { user, loading, logout } = useAuth();
  const { unread } = useSocket();
  const items = useVisibleNav();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <nav aria-label="Điều hướng chính" className="sticky top-0 hidden h-dvh flex-col gap-1 py-5 md:flex md:w-20 lg:w-64">
      <div className="mb-4 px-3 lg:px-4">
        <span className="lg:hidden">
          <Logo compact />
        </span>
        <span className="hidden lg:block">
          <Logo />
        </span>
      </div>
      <ul className="flex flex-col gap-1 px-2">
        {items.map((item) => {
          const active = isActive(pathname, item.href);
          const count = item.badge ? unread[item.badge] : 0;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                title={item.label}
                className={cn(
                  "relative flex h-12 items-center gap-3 rounded-2xl px-3 text-[15px] font-semibold transition justify-center lg:justify-start",
                  active ? "bg-primary-soft text-primary" : "text-foreground hover:bg-surface-secondary",
                )}
              >
                <Icon name={item.icon} size={24} active={active} />
                <span className="hidden lg:inline">{item.label}</span>
                {count ? <Badge count={count} className="absolute top-1.5 left-8 lg:static lg:ml-auto" /> : null}
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="mt-auto flex flex-col gap-3 px-2">
        <div className="hidden lg:block">
          <ThemeSwitcher />
        </div>
        {loading ? null : user ? (
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="flex w-full items-center gap-3 rounded-2xl p-2 text-left hover:bg-surface-secondary justify-center lg:justify-start"
            >
              <Avatar src={user.avatarUrl} name={user.fullName} size={40} />
              <span className="hidden min-w-0 flex-1 lg:block">
                <span className="block truncate text-sm font-bold">{user.fullName}</span>
                <span className="block truncate text-xs text-muted-foreground">@{user.username}</span>
              </span>
              <Icon name="more" size={18} className="hidden lg:block" />
            </button>
            <div className="absolute bottom-full left-0 mb-2 w-56">
              <Menu
                open={menuOpen}
                onClose={() => setMenuOpen(false)}
                align="left"
                items={[
                  { label: "Trang cá nhân", onSelect: () => router.push(user.username ? `/@${user.username}` : "/") },
                  { label: "Cài đặt", onSelect: () => router.push("/settings"), hidden: !FEATURES.settings },
                  { label: "Đăng xuất", onSelect: () => void logout(), danger: true },
                ]}
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <Link href="/login" className="hidden lg:block">
              <Button fullWidth>Đăng nhập</Button>
            </Link>
            <Link href="/register" className="hidden lg:block">
              <Button fullWidth variant="secondary">
                Tạo tài khoản
              </Button>
            </Link>
            <Link href="/login" className="lg:hidden" aria-label="Đăng nhập">
              <span className="flex h-12 items-center justify-center rounded-2xl bg-accent-gradient text-white">
                <Icon name="profile" size={24} />
              </span>
            </Link>
          </div>
        )}
      </div>
    </nav>
  );
}

/** Thanh tab dưới cho màn nhỏ, giống app mobile. */
export function BottomTabs() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { unread } = useSocket();
  if (pathname.startsWith("/messages/") || pathname.startsWith("/call")) return null;
  const profileHref = user ? (user.username ? `/@${user.username}` : "/settings") : "/login";
  const tabs: NavItem[] = user
    ? [
        { href: "/", label: "Trang chủ", icon: "feed" },
        { href: "/explore", label: "Khám phá", icon: "explore" },
        { href: "/messages", label: "Tin nhắn", icon: "chat", badge: "messages" },
        { href: "/notifications", label: "Thông báo", icon: "bell", badge: "notifications" },
        { href: "/menu", label: "Menu", icon: "menu" },
      ].filter((tab) => isRouteReady(tab.href)) as NavItem[]
    : [
        { href: "/", label: "Trang chủ", icon: "feed" },
        { href: "/explore", label: "Khám phá", icon: "explore" },
        { href: profileHref, label: "Đăng nhập", icon: "profile" },
      ];
  return (
    <nav
      aria-label="Điều hướng"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="flex">
        {tabs.map((tab) => {
          const active = isActive(pathname, tab.href);
          const count = tab.badge ? unread[tab.badge] : 0;
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn("relative flex h-15 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold", active ? "text-primary" : "text-muted-foreground")}
              >
                <Icon name={tab.icon} size={24} active={active} />
                {tab.label}
                {count ? <Badge count={count} className="absolute top-1.5 left-1/2 ml-1" /> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Thanh trên cùng cho màn nhỏ. */
export function MobileTopBar() {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/90 px-4 backdrop-blur md:hidden">
      <Logo />
      <div className="flex items-center gap-1">
        <Link href="/explore" aria-label="Tìm kiếm" className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-surface-secondary">
          <Icon name="search" size={22} />
        </Link>
        <ThemeSwitcher compact />
      </div>
    </header>
  );
}
