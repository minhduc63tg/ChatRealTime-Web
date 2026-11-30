import { BottomTabs, MobileTopBar, SideNav } from "@/components/layout/Nav";
import { RightRail } from "@/components/layout/RightRail";

/** Bố cục 3 cột: điều hướng trái · nội dung · gợi ý (desktop); thanh tab dưới (mobile). */
export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-7xl gap-6 md:px-4">
      <SideNav />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopBar />
        <main id="main" className="mx-auto w-full max-w-2xl flex-1 px-3 pt-4 pb-24 md:px-0 md:pb-10">
          {children}
        </main>
      </div>
      <RightRail />
      <BottomTabs />
    </div>
  );
}
