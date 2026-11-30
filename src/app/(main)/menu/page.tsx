"use client";

import Link from "next/link";
import { Avatar, Button, Card } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { ThemeSwitcher, useVisibleNav } from "@/components/layout/Nav";
import { useAuth } from "@/components/providers/AuthProvider";

/** Menu cho màn nhỏ (tab "Menu"): hồ sơ, các mục điều hướng, giao diện, đăng xuất. Proxy chặn khách. */
export default function MenuPage() {
  const { user, logout } = useAuth();
  const items = useVisibleNav().filter((item) => item.href !== "/");
  return (
    <>
      <h1 className="mb-4 px-1 text-2xl font-extrabold">Menu</h1>
      {user ? (
        <Link href={user.username ? `/@${user.username}` : "/"}>
          <Card className="mb-4 flex items-center gap-3 p-4 hover:bg-surface-secondary">
            <Avatar src={user.avatarUrl} name={user.fullName} size={52} />
            <span className="min-w-0">
              <span className="block truncate font-bold">{user.fullName}</span>
              <span className="block truncate text-sm text-muted-foreground">Xem trang cá nhân của bạn</span>
            </span>
          </Card>
        </Link>
      ) : null}
      <Card as="section" className="mb-4">
        <ul className="divide-y divide-border">
          {items.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className="flex items-center gap-3 px-4 py-3.5 font-semibold hover:bg-surface-secondary">
                <Icon name={item.icon} size={22} className="text-primary" />
                {item.label}
                <Icon name="forward" size={18} className="ml-auto text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <Card className="mb-4 p-4">
        <p className="mb-2 text-sm font-semibold">Giao diện</p>
        <ThemeSwitcher />
      </Card>
      {user ? (
        <Button variant="secondary" leftIcon="logout" fullWidth onClick={() => void logout()} className="text-danger">
          Đăng xuất
        </Button>
      ) : null}
    </>
  );
}
