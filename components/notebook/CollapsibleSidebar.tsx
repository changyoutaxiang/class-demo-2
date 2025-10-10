/**
 * 可折叠侧边栏容器
 *
 * 提供平滑的展开/折叠动画和状态管理
 */

'use client';

import { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { LAYOUT_SIZES, TRANSITION_DURATION } from '@/types/notebook-layout';

interface CollapsibleSidebarProps {
  /** 侧边栏内容 */
  children: ReactNode;
  /** 是否可见 */
  isVisible: boolean;
  /** 展开时的宽度 (px) */
  width?: number;
  /** 侧边栏位置 */
  position?: 'left' | 'right';
  /** 是否显示边框 */
  showBorder?: boolean;
  /** 自定义类名 */
  className?: string;
}

export function CollapsibleSidebar({
  children,
  isVisible,
  width = 280,
  position = 'left',
  showBorder = true,
  className,
}: CollapsibleSidebarProps) {
  if (!isVisible) {
    return null;
  }

  const borderClass = showBorder
    ? position === 'left'
      ? 'border-r border-border'
      : 'border-l border-border'
    : '';

  return (
    <div
      className={cn(
        'flex-shrink-0 overflow-hidden transition-all duration-300 ease-in-out',
        borderClass,
        className
      )}
      style={{
        width: `${width}px`,
        transitionDuration: `${TRANSITION_DURATION.SIDEBAR}ms`,
      }}
    >
      {children}
    </div>
  );
}

/**
 * 项目树侧边栏 (支持展开/折叠状态)
 */
interface ProjectTreeSidebarProps {
  /** 侧边栏内容 */
  children: ReactNode;
  /** 状态: 'expanded' | 'collapsed' | 'hidden' */
  state: 'expanded' | 'collapsed' | 'hidden';
  /** 自定义类名 */
  className?: string;
}

export function ProjectTreeSidebar({ children, state, className }: ProjectTreeSidebarProps) {
  if (state === 'hidden') {
    return null;
  }

  const width =
    state === 'expanded'
      ? LAYOUT_SIZES.PROJECT_TREE_EXPANDED
      : LAYOUT_SIZES.PROJECT_TREE_COLLAPSED;

  return (
    <div
      className={cn(
        'flex-shrink-0 overflow-hidden transition-all duration-300 ease-in-out border-r border-border',
        className
      )}
      style={{
        width: `${width}px`,
        transitionDuration: `${TRANSITION_DURATION.SIDEBAR}ms`,
      }}
    >
      {children}
    </div>
  );
}

/**
 * 笔记列表侧边栏
 */
interface NotebookListSidebarProps {
  /** 侧边栏内容 */
  children: ReactNode;
  /** 是否可见 */
  isVisible: boolean;
  /** 自定义类名 */
  className?: string;
}

export function NotebookListSidebar({ children, isVisible, className }: NotebookListSidebarProps) {
  return (
    <CollapsibleSidebar
      isVisible={isVisible}
      width={LAYOUT_SIZES.NOTEBOOK_LIST}
      position="left"
      showBorder={true}
      className={className}
    >
      {children}
    </CollapsibleSidebar>
  );
}

/**
 * AI助手侧边栏 (带关闭按钮,仿 Notion 设计)
 */
interface AIAssistantSidebarProps {
  /** 侧边栏内容 */
  children: ReactNode;
  /** 是否可见 */
  isVisible: boolean;
  /** 自定义类名 */
  className?: string;
  /** 关闭回调 */
  onClose?: () => void;
}

export function AIAssistantSidebar({ children, isVisible, className, onClose }: AIAssistantSidebarProps) {
  if (!isVisible) {
    return null;
  }

  return (
    <div
      className={cn(
        'flex-shrink-0 flex flex-col overflow-hidden transition-all duration-300 ease-in-out border-l border-border bg-background',
        className
      )}
      style={{
        width: `${LAYOUT_SIZES.AI_ASSISTANT}px`,
        transitionDuration: `${TRANSITION_DURATION.SIDEBAR}ms`,
      }}
    >
      {/* 顶部关闭按钮条 (仿 Notion) */}
      {onClose && (
        <div className="h-10 border-b border-border flex items-center justify-end px-2 flex-shrink-0">
          <button
            onClick={onClose}
            className="h-6 w-6 flex items-center justify-center rounded hover:bg-accent transition-colors"
            title="关闭 AI 侧边栏"
          >
            {/* 双箭头向右图标 (») */}
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="text-muted-foreground"
            >
              <path
                d="M10 4L6 8L10 12"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M13 4L9 8L13 12"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      )}
      {/* AI 助手内容区域 */}
      <div className="flex-1 min-h-0 overflow-auto">
        {children}
      </div>
    </div>
  );
}
