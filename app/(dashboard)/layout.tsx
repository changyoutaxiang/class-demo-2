"use client";

import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { KeyboardShortcutsProvider } from "@/components/providers/keyboard-shortcuts-provider";
import { DashboardAuthGuard } from "@/components/auth/auth-guard";
import { QuickCreateContainer } from "@/components/ai/quick-create-container";
import { PageContextProvider } from "@/contexts/page-context";
import { useUIStore } from "@/store/ui-store";
import { cn } from "@/lib/utils";

// 主布局 - PRD 3.2.1定义的布局结构
export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const sidebarCollapsed = useUIStore((state) => state.sidebarCollapsed);

  return (
    <DashboardAuthGuard>
      <PageContextProvider>
        <KeyboardShortcutsProvider>
          <div className="min-h-screen bg-[#0f172a]">
            {/* Header - 固定高度60px */}
            <Header />

            {/* Sidebar - 展开时280px，折叠时80px */}
            <Sidebar />

            {/* 主内容区 - 自适应宽度 */}
            <main
              className={cn(
                "mt-[60px] p-6 h-[calc(100vh-60px)] transition-all duration-300 ease-in-out will-change-[margin-left]",
                sidebarCollapsed ? "ml-[68px]" : "ml-[280px]"
              )}
            >
              <div className="mx-auto max-w-[1640px] h-full">
                {children}
              </div>
            </main>

            {/* AI快速创建气泡 - 固定在右下角 */}
            <QuickCreateContainer />
          </div>
        </KeyboardShortcutsProvider>
      </PageContextProvider>
    </DashboardAuthGuard>
  );
}