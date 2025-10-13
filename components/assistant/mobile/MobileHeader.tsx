"use client";

import { Button } from "@/components/ui/button";
import { Sparkles, Menu, Settings } from "lucide-react";

interface MobileHeaderProps {
  onMenuClick?: () => void;
  onSettingsClick?: () => void;
}

/**
 * 移动端顶部工具栏
 *
 * 功能：
 * - 显示 AI 助手标题和图标
 * - 菜单按钮（TODO：后续实现侧边栏）
 * - 设置按钮（TODO：后续实现设置面板）
 *
 * @example
 * ```tsx
 * <MobileHeader
 *   onMenuClick={() => setMenuOpen(true)}
 *   onSettingsClick={() => setSettingsOpen(true)}
 * />
 * ```
 */
export function MobileHeader({ onMenuClick, onSettingsClick }: MobileHeaderProps) {
  return (
    <header
      className="mobile-header-safe flex items-center justify-between px-4 border-b border-gray-700"
      style={{
        backgroundColor: "rgba(30, 41, 59, 0.9)",
        backdropFilter: "blur(16px)",
      }}
    >
      {/* 左侧：菜单按钮 */}
      <Button
        variant="ghost"
        size="icon"
        onClick={onMenuClick}
        aria-label="菜单"
        className="mobile-touch-highlight"
      >
        <Menu className="h-5 w-5 text-gray-300" />
      </Button>

      {/* 中间：标题 */}
      <div className="flex items-center gap-2">
        <Sparkles className="h-5 w-5 text-purple-500" />
        <h1 className="text-lg font-semibold text-white">AI 助手</h1>
      </div>

      {/* 右侧：设置按钮 */}
      <Button
        variant="ghost"
        size="icon"
        onClick={onSettingsClick}
        aria-label="设置"
        className="mobile-touch-highlight"
      >
        <Settings className="h-5 w-5 text-gray-300" />
      </Button>
    </header>
  );
}
