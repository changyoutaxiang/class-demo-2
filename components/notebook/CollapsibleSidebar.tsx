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
  /** 是否启用悬停展开 (仅在折叠时) */
  hoverExpand?: boolean;
}

export function CollapsibleSidebar({
  children,
  isVisible,
  width = 280,
  position = 'left',
  showBorder = true,
  className,
  hoverExpand = false,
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
 * AI助手侧边栏
 */
interface AIAssistantSidebarProps {
  /** 侧边栏内容 */
  children: ReactNode;
  /** 是否可见 */
  isVisible: boolean;
  /** 自定义类名 */
  className?: string;
}

export function AIAssistantSidebar({ children, isVisible, className }: AIAssistantSidebarProps) {
  return (
    <CollapsibleSidebar
      isVisible={isVisible}
      width={LAYOUT_SIZES.AI_ASSISTANT}
      position="right"
      showBorder={true}
      className={className}
    >
      {children}
    </CollapsibleSidebar>
  );
}
