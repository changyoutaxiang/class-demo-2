/**
 * 视图模式切换器
 *
 * 提供快速切换笔记本视图模式的UI组件（两个独立按钮）
 */

'use client';

import {
  LayoutGrid,
  Maximize2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useNotebookLayoutStore } from '@/lib/stores/notebookLayoutStore';
import type { ViewMode } from '@/types/notebook-layout';
import { VIEW_MODE_METADATA } from '@/types/notebook-layout';

interface ViewModeSwitcherProps {
  /** 自定义类名 */
  className?: string;
}

/**
 * 视图模式图标映射
 */
const VIEW_MODE_ICONS: Record<ViewMode, React.ComponentType<{ className?: string }>> = {
  browse: LayoutGrid,
  focus: Maximize2,
};

/**
 * 视图模式切换器 - 两个独立按钮版本
 * 用户只需点击一次即可切换视图
 */
export function ViewModeSwitcher({ className }: ViewModeSwitcherProps) {
  const { viewMode, setViewMode } = useNotebookLayoutStore();

  const modes: ViewMode[] = ['browse', 'focus'];

  return (
    <div className={cn('flex items-center gap-1 bg-muted/50 rounded-lg p-1', className)}>
      {modes.map((mode) => {
        const metadata = VIEW_MODE_METADATA[mode];
        const Icon = VIEW_MODE_ICONS[mode];
        const isActive = viewMode === mode;

        return (
          <Button
            key={mode}
            variant={isActive ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setViewMode(mode)}
            className={cn(
              'h-8 px-3 gap-2 transition-all',
              isActive && 'bg-background shadow-sm'
            )}
            title={`${metadata.label} (${metadata.shortcut})`}
          >
            <Icon className="h-4 w-4" />
            <span className="text-sm">{metadata.label}</span>
          </Button>
        );
      })}
    </div>
  );
}

/**
 * 快速切换按钮组 (工具栏使用)
 */
interface QuickViewModeSwitcherProps {
  className?: string;
}

export function QuickViewModeSwitcher({ className }: QuickViewModeSwitcherProps) {
  const { viewMode, setViewMode } = useNotebookLayoutStore();

  const modes: ViewMode[] = ['browse', 'focus'];

  return (
    <div className={cn('flex items-center gap-1', className)}>
      {modes.map((mode) => {
        const metadata = VIEW_MODE_METADATA[mode];
        const Icon = VIEW_MODE_ICONS[mode];
        const isActive = viewMode === mode;

        return (
          <Button
            key={mode}
            variant={isActive ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setViewMode(mode)}
            className="h-8 w-8 p-0"
            title={`${metadata.label} ${metadata.shortcut ? `(${metadata.shortcut})` : ''}`}
          >
            <Icon className="h-4 w-4" />
          </Button>
        );
      })}
    </div>
  );
}
