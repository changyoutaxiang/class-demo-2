/**
 * AI 侧边栏切换按钮
 *
 * 仿照 Notion 的设计，在右上角提供 AI 对话入口
 */

'use client';

import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNotebookLayoutStore } from '@/lib/stores/notebookLayoutStore';
import { cn } from '@/lib/utils';

interface AIToggleButtonProps {
  /** 是否有选中的笔记 */
  hasSelectedNotebook?: boolean;
  /** 自定义类名 */
  className?: string;
}

/**
 * AI 侧边栏切换按钮
 *
 * 显示在顶部工具栏右侧，点击后打开/关闭 AI 侧边栏
 */
export function AIToggleButton({ hasSelectedNotebook = false, className }: AIToggleButtonProps) {
  const { sidebarState, toggleAIAssistant } = useNotebookLayoutStore();
  const isAIVisible = sidebarState.aiAssistant === 'visible';

  return (
    <Button
      variant={isAIVisible ? 'default' : 'outline'}
      size="sm"
      onClick={toggleAIAssistant}
      disabled={!hasSelectedNotebook}
      className={cn(
        'gap-2 transition-all',
        isAIVisible && 'bg-primary text-primary-foreground',
        className
      )}
      title={hasSelectedNotebook ? 'AI 对话助手' : '请先选择一个笔记'}
    >
      <Sparkles className="h-4 w-4" />
      <span className="text-sm">AI 对话</span>
    </Button>
  );
}
