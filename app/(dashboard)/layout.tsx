"use client";

import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { KeyboardShortcutsProvider } from "@/components/providers/keyboard-shortcuts-provider";
import { DashboardAuthGuard } from "@/components/auth/auth-guard";
import { PageContextProvider } from "@/contexts/page-context";
import { ReactNode } from "react";

// 响应式布局 - 移动端全屏，桌面端固定侧边栏102px
// Next.js 15 修复: 显式类型声明，避免自动注入 params 导致的只读属性错误
interface DashboardLayoutProps {
  children: ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <DashboardAuthGuard>
      <PageContextProvider>
        <KeyboardShortcutsProvider>
          <div className="min-h-screen bg-[#0f172a]">
            {/* Header - 响应式高度 */}
            <Header />

            {/* Sidebar - 桌面端显示，移动端隐藏 */}
            <Sidebar />

            {/* 主内容区 - 响应式布局 */}
            <main className="ml-0 lg:ml-[102px] mt-14 md:mt-[60px] p-4 md:p-6 h-[calc(100vh-3.5rem)] md:h-[calc(100vh-60px)]">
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