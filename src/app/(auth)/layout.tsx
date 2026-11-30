import { Logo, ThemeSwitcher } from "@/components/layout/Nav";

/** Trang đăng nhập/đăng ký: thẻ giữa màn hình, nền gradient nhẹ. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-40 h-96 w-96 rounded-full bg-accent-from/20 blur-3xl" />
        <div className="absolute -right-40 -bottom-40 h-96 w-96 rounded-full bg-accent-to/20 blur-3xl" />
      </div>
      <header className="relative flex items-center justify-between px-5 py-4">
        <Logo />
        <ThemeSwitcher compact />
      </header>
      <main id="main" className="relative flex flex-1 items-center justify-center px-4 pb-10">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
