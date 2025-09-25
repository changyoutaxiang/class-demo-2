"use client";

import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { KeyboardShortcutsProvider } from "@/components/providers/keyboard-shortcuts-provider";
import { AIChatAssistant } from "@/components/ai/ai-chat-assistant";
import { DashboardAuthGuard } from "@/components/auth/auth-guard";

// 主布局 - PRD 3.2.1定义的布局结构
export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardAuthGuard>
      <KeyboardShortcutsProvider>
        <div className="min-h-screen bg-[#0f172a]">
          {/* Header - 固定高度60px */}
          <Header />

          {/* Sidebar - 固定宽度280px */}
          <Sidebar />

          {/* 主内容区 - 自适应宽度 */}
          <main className="ml-[280px] mt-[60px] p-6">
            <div className="mx-auto max-w-[1640px]">
              {children}
            </div>
          </main>

          {/* AI聊天助手 */}
          <AIChatAssistant />
        </div>
      </KeyboardShortcutsProvider>
    </DashboardAuthGuard>
  );
}