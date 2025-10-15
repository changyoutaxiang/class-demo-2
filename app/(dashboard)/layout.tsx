"use client";

import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { KeyboardShortcutsProvider } from "@/components/providers/keyboard-shortcuts-provider";
import { DashboardAuthGuard } from "@/components/auth/auth-guard";
import { DesktopOnlyGuard } from "@/components/layout/desktop-only-guard";
import { PageContextProvider } from "@/contexts/page-context";
import { ReactNode } from "react";

/**
 * 后台应用通用布局
 *
 * 用于所有需要认证的后台页面:
 * - 工作台、项目管理、看板视图、记事本等
 * - 响应式设计: 移动端全屏,桌面端固定侧边栏(102px)
 *
 * 注意: 原仪表盘功能已移除,根路由现重定向到工作台
 * Next.js 15 修复: 显式类型声明,避免自动注入 params 导致的只读属性错误
 *
 * 移动端访问控制:
 * - 使用 DesktopOnlyGuard 保护桌面端页面
 * - 移动端访问时自动引导到 /assistant 页面
 * - 桌面端正常显示完整后台界面
 */
interface DashboardLayoutProps {
  children: ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <DashboardAuthGuard>
      <DesktopOnlyGuard mobileRedirectPath="/assistant">
        <PageContextProvider>
          <KeyboardShortcutsProvider>
            <div className="min-h-screen bg-[#0f172a]">
              {/* Header - 响应式高度 */}
              <Header />

              {/* Sidebar - 桌面端显示,移动端隐藏 */}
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
      </DesktopOnlyGuard>
    </DashboardAuthGuard>
  );
}
