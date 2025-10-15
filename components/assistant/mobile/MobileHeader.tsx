"use client";

import { Button } from "@/components/ui/button";
import { Sparkles, Menu } from "lucide-react";

interface MobileHeaderProps {
  onMenuClick?: () => void;
  canGenerateProject?: boolean;
  onGenerateProject?: () => void;
  menuOpen?: boolean;
}

/**
 * 移动端顶部工具栏
 *
 * 功能:
 * - 显示 AI 助手标题和图标
 * - 菜单按钮(控制质量指标面板)
 * - 项目生成按钮(条件显示)
 *
 * @example
 * ```tsx
 * <MobileHeader
 *   onMenuClick={() => setMenuOpen(true)}
 *   canGenerateProject={true}
 *   onGenerateProject={() => handleGenerate()}
 *   menuOpen={menuOpen}
 * />
 * ```
 */
export function MobileHeader({
  onMenuClick,
  canGenerateProject = false,
  onGenerateProject,
  menuOpen = false,
}: MobileHeaderProps) {
  return (
    <header
      className="mobile-header-safe flex items-center justify-between px-4 py-3 border-b border-gray-700 mobile-no-zoom"
      style={{
        backgroundColor: "rgba(30, 41, 59, 0.9)",
        backdropFilter: "blur(16px)",
      }}
    >
      {/* 左侧:标题 */}
      <div className="flex items-center gap-2">
        <Sparkles className="h-5 w-5 text-purple-500" aria-hidden="true" />
        <h1 className="text-lg font-semibold text-white">AI 助手</h1>
      </div>

      {/* 右侧:操作按钮 */}
      <div className="flex items-center gap-2">
        {/* 项目生成按钮(只在可用时显示)*/}
        {canGenerateProject && onGenerateProject && (
          <Button
            onClick={onGenerateProject}
            size="sm"
            className="h-9 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 mobile-button-press"
            aria-label="生成项目"
          >
            <Sparkles className="h-4 w-4 mr-1" aria-hidden="true" />
            生成
          </Button>
        )}

        {/* 菜单按钮 */}
        <Button
          variant="ghost"
          size="icon"
          onClick={onMenuClick}
          aria-label={menuOpen ? "关闭菜单" : "打开菜单"}
          aria-expanded={menuOpen}
          aria-controls="mobile-quality-menu"
          className="h-9 w-9 mobile-touch-highlight"
        >
          <Menu className="h-5 w-5 text-gray-300" aria-hidden="true" />
        </Button>
      </div>
    </header>
  );
}
