"use client";

import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { KeyboardShortcutsProvider } from "@/components/providers/keyboard-shortcuts-provider";
import { DashboardAuthGuard } from "@/components/auth/auth-guard";
import { PageContextProvider } from "@/contexts/page-context";

// 极简布局 - 固定侧边栏宽度102px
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

            {/* Sidebar - 永久102px宽度 */}
            <Sidebar />

            {/* 主内容区 - 固定左边距102px */}
            <main className="ml-[102px] mt-[60px] p-6 h-[calc(100vh-60px)]">
              <div className="mx-auto max-w-[1640px] h-full">
                {children}
              </div>
            </main>
          </div>
        </KeyboardShortcutsProvider>
      </PageContextProvider>
    </DashboardAuthGuard>
  );
}