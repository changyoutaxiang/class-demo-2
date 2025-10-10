/**
 * 视图模式切换器
 *
 * 提供快速切换笔记本视图模式的UI组件
 */

'use client';

import { useState } from 'react';
import {
  LayoutGrid,
  Maximize2,
  Sparkles,
  FolderTree,
  ChevronDown,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { useNotebookLayoutStore } from '@/lib/stores/notebookLayoutStore';
import type { ViewMode } from '@/types/notebook-layout';
import { VIEW_MODE_METADATA } from '@/types/notebook-layout';

interface ViewModeSwitcherProps {
  /** 是否显示为紧凑模式 (只显示图标) */
  compact?: boolean;
  /** 自定义类名 */
  className?: string;
}

/**
 * 视图模式图标映射
 */
const VIEW_MODE_ICONS: Record<ViewMode, React.ComponentType<{ className?: string }>> = {
  default: LayoutGrid,
  focus: Maximize2,
  'ai-collaborate': Sparkles,
  browse: FolderTree,
};

export function ViewModeSwitcher({ compact = false, className }: ViewModeSwitcherProps) {
  const { viewMode, setViewMode } = useNotebookLayoutStore();
  const [isOpen, setIsOpen] = useState(false);

  const currentMetadata = VIEW_MODE_METADATA[viewMode];
  const CurrentIcon = VIEW_MODE_ICONS[viewMode];

  const handleViewModeChange = (mode: ViewMode) => {
    setViewMode(mode);
    setIsOpen(false);
  };

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size={compact ? 'sm' : 'default'}
          className={cn(
            'gap-2',
            compact && 'h-8 w-8 p-0',
            className
          )}
        >
          <CurrentIcon className={cn('h-4 w-4', !compact && 'mr-1')} />
          {!compact && (
            <>
              <span className="text-sm">{currentMetadata.label}</span>
              <ChevronDown className="h-3 w-3 opacity-50" />
            </>
          )}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          选择视图模式
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        {(Object.keys(VIEW_MODE_METADATA) as ViewMode[]).map((mode) => {
          const metadata = VIEW_MODE_METADATA[mode];
          const Icon = VIEW_MODE_ICONS[mode];
          const isActive = viewMode === mode;

          return (
            <DropdownMenuItem
              key={mode}
              onClick={() => handleViewModeChange(mode)}
              className={cn(
                'cursor-pointer',
                isActive && 'bg-accent'
              )}
            >
              <div className="flex items-start gap-3 w-full">
                <Icon className={cn(
                  'h-4 w-4 mt-0.5 flex-shrink-0',
                  isActive ? 'text-primary' : 'text-muted-foreground'
                )} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className={cn(
                      'text-sm font-medium',
                      isActive && 'text-primary'
                    )}>
                      {metadata.label}
                    </span>
                    {metadata.shortcut && (
                      <kbd className="hidden sm:inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground opacity-100">
                        {metadata.shortcut}
                      </kbd>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {metadata.description}
                  </p>
                </div>
              </div>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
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

  const modes: ViewMode[] = ['default', 'focus', 'ai-collaborate', 'browse'];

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
