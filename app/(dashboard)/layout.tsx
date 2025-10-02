"use client";

import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { KeyboardShortcutsProvider } from "@/components/providers/keyboard-shortcuts-provider";
import { DashboardAuthGuard } from "@/components/auth/auth-guard";
import { QuickCreateContainer } from "@/components/ai/quick-create-container";
import { PageContextProvider } from "@/contexts/page-context";

// 极简布局 - 固定侧边栏宽度68px
export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardAuthGuard>
      <PageContextProvider>
        <KeyboardShortcutsProvider>
          <div className="min-h-screen bg-[#0f172a]">
            {/* Header - 固定高度60px */}
            <Header />

            {/* Sidebar - 永久68px宽度 */}
            <Sidebar />

            {/* 主内容区 - 固定左边距68px */}
            <main className="ml-[68px] mt-[60px] p-6 h-[calc(100vh-60px)]">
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