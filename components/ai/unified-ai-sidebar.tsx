/**
 * 统一 AI 侧边栏组件
 *
 * 功能：
 * 1. 从右侧滑入的侧边栏（宽度 65%，最小 800px，最大 1600px）
 * 2. 支持两种模式切换：
 *    - 快速创建模式：复用 QuickCreatePanel 的逻辑
 *    - AI 对话模式：嵌入 AIAssistant 组件
 * 3. 毛玻璃效果和流畅动画
 */

'use client';

import { useEffect } from 'react';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Wand2, MessageCircle, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ContentType, SidebarMode } from '@/lib/stores/ai-assistant-store';
import { AIAssistant } from './ai-assistant';
import { QuickCreateContent } from './quick-create-content';
import { Button } from '@/components/ui/button';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';

interface UnifiedAISidebarProps {
  /** 侧边栏是否打开 */
  open: boolean;

  /** 当前模式 */
  mode: SidebarMode;

  /** 快速创建类型 */
  createType: ContentType;

  /** 关闭回调 */
  onClose: () => void;

  /** 模式切换回调 */
  onModeChange: (mode: SidebarMode) => void;
}

export function UnifiedAISidebar({
  open,
  mode,
  createType,
  onClose,
  onModeChange,
}: UnifiedAISidebarProps) {
  /**
   * 处理快捷键
   */
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // ESC 关闭侧边栏
      if (e.key === 'Escape') {
        onClose();
      }

      // Ctrl/Cmd + 1: 切换到快速创建
      if ((e.ctrlKey || e.metaKey) && e.key === '1') {
        e.preventDefault();
        onModeChange('quick-create');
      }

      // Ctrl/Cmd + 2: 切换到 AI 对话
      if ((e.ctrlKey || e.metaKey) && e.key === '2') {
        e.preventDefault();
        onModeChange('ai-chat');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose, onModeChange]);

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent
        side="right"
        className={cn(
          'w-[65vw] min-w-[800px] max-w-[1600px] p-0',
          'bg-slate-900/95 backdrop-blur-xl',
          'border-l border-white/10',
          'shadow-2xl',
          'flex flex-col',
          'overflow-hidden',
          // 隐藏默认的关闭按钮（使用自定义的）
          '[&>button]:hidden'
        )}
      >
        {/* 可访问性：隐藏的标题和描述（屏幕阅读器可读） */}
        <VisuallyHidden>
          <SheetTitle>AI 助手</SheetTitle>
          <SheetDescription>
            {mode === 'quick-create' ? '快速创建任务、项目或笔记' : 'AI 对话助手'}
          </SheetDescription>
        </VisuallyHidden>

        {/* 头部：Tab 切换 + 关闭按钮 */}
        <div className="flex items-center justify-between h-16 px-6 border-b border-white/10 bg-slate-950/50 flex-shrink-0">
          {/* Tab 切换 */}
          <Tabs value={mode} onValueChange={(value) => onModeChange(value as SidebarMode)}>
            <TabsList className="bg-slate-800/50">
              <TabsTrigger
                value="quick-create"
                className={cn(
                  'flex items-center gap-2 px-4 py-2',
                  'data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-500 data-[state=active]:to-blue-500',
                  'data-[state=active]:text-white',
                  'transition-all duration-200'
                )}
              >
                <Wand2 className="w-4 h-4" />
                <span>快速创建</span>
              </TabsTrigger>
              <TabsTrigger
                value="ai-chat"
                className={cn(
                  'flex items-center gap-2 px-4 py-2',
                  'data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-500 data-[state=active]:to-blue-500',
                  'data-[state=active]:text-white',
                  'transition-all duration-200'
                )}
              >
                <MessageCircle className="w-4 h-4" />
                <span>AI 对话</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {/* 关闭按钮 */}
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="text-slate-400 hover:text-white hover:bg-slate-800/50"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* 内容区域 */}
        <div className="flex-1 overflow-hidden">
          {mode === 'quick-create' ? (
            // 快速创建模式 - 使用 QuickCreateContent 组件
            <QuickCreateContent
              type={createType}
              onClose={onClose}
            />
          ) : (
            // AI 对话模式
            <div className="h-full p-6 overflow-y-auto">
              <AIAssistant className="h-full" />
            </div>
          )}
        </div>

        {/* 快捷键提示（开发环境） */}
        {process.env.NODE_ENV === 'development' && (
          <div className="px-6 py-2 text-xs text-slate-500 border-t border-white/5 flex-shrink-0">
            <div>ESC: 关闭</div>
            <div>Ctrl/Cmd + 1: 快速创建</div>
            <div>Ctrl/Cmd + 2: AI 对话</div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
