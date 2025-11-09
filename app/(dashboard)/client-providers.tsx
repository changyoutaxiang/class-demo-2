"use client";

import { KeyboardShortcutsProvider } from "@/components/providers/keyboard-shortcuts-provider";
// 使用修复版本的DesktopOnlyGuard
import { DesktopOnlyGuard } from "@/components/layout/desktop-only-guard-fixed";
import { PageContextProvider } from "@/contexts/page-context";
import { ReactNode } from "react";

/**
 * 集中管理Dashboard的客户端Providers
 *
 * 包含的Providers:
 * - DesktopOnlyGuard: 移动端访问控制（修复版）
 * - PageContextProvider: 页面上下文状态
 * - KeyboardShortcutsProvider: 快捷键支持
 *
 * 从服务器组件调用，减少客户端hydration负担
 */
interface ClientProvidersProps {
  children: ReactNode;
}

export function ClientProviders({ children }: ClientProvidersProps) {
  return (
    <DesktopOnlyGuard mobileRedirectPath="/assistant">
      <PageContextProvider>
        <KeyboardShortcutsProvider>
          {children}
        </KeyboardShortcutsProvider>
      </PageContextProvider>
    </DesktopOnlyGuard>
  );
}
