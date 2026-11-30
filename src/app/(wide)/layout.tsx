import { BottomTabs, SideNav } from "@/components/layout/Nav";

/** Bố cục rộng (tin nhắn, quản trị): không có cột gợi ý bên phải. */
export default function WideLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh gap-4 md:pl-4">
      <SideNav />
      <main id="main" className="min-w-0 flex-1 pb-16 md:pb-0">
        {children}
      </main>
      <BottomTabs />
    </div>
  );
}
