'use client';

/**
 * 懒加载的 EditorToolbar 包装器
 *
 * 优化目标:
 * - 减少初始bundle大小 ~20-30 KB
 * - 与 LazyTiptapEditor 配合,完整实现编辑器懒加载
 * - 只在实际使用编辑器时加载工具栏
 *
 * 技术细节:
 * - 使用 next/dynamic 实现代码分割
 * - 禁用 SSR (工具栏依赖 Editor 实例)
 * - 提供简化的加载状态
 */

import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/skeleton';
import type { Editor } from '@tiptap/react';

export interface EditorToolbarProps {
  editor: Editor | null;
  onAIAction?: (action: 'title' | 'summary' | 'keywords' | 'polish' | 'tags') => void;
  showAIButtons?: boolean;
}

// 懒加载 EditorToolbar 组件
const EditorToolbarComponent = dynamic(
  () => import('./EditorToolbar').then(mod => ({ default: mod.EditorToolbar })),
  {
    loading: () => <ToolbarSkeleton />,
    // 禁用 SSR 原因:
    // 1. 工具栏完全依赖 Editor 实例(客户端对象)
    // 2. 包含交互按钮,必须在客户端渲染
    // 3. 与 LazyTiptapEditor 保持一致的加载策略
    ssr: false,
  }
);

/**
 * 工具栏加载骨架屏
 * 模拟真实工具栏的按钮布局
 */
function ToolbarSkeleton() {
  return (
    <div className="flex items-center gap-1 border-b border-border bg-background p-2">
      {/* 文本格式化按钮组 */}
      <div className="flex items-center gap-1 border-r border-border pr-2">
        <Skeleton className="h-8 w-8" />
        <Skeleton className="h-8 w-8" />
        <Skeleton className="h-8 w-8" />
      </div>

      {/* 标题按钮组 */}
      <div className="flex items-center gap-1 border-r border-border px-2">
        <Skeleton className="h-8 w-8" />
        <Skeleton className="h-8 w-8" />
        <Skeleton className="h-8 w-8" />
      </div>

      {/* 列表按钮组 */}
      <div className="flex items-center gap-1 border-r border-border px-2">
        <Skeleton className="h-8 w-8" />
        <Skeleton className="h-8 w-8" />
        <Skeleton className="h-8 w-8" />
      </div>

      {/* 插入按钮组 */}
      <div className="flex items-center gap-1 border-r border-border px-2">
        <Skeleton className="h-8 w-8" />
        <Skeleton className="h-8 w-8" />
      </div>

      {/* 撤销/重做 */}
      <div className="flex items-center gap-1 border-r border-border px-2">
        <Skeleton className="h-8 w-8" />
        <Skeleton className="h-8 w-8" />
      </div>

      {/* AI 按钮组 */}
      <div className="flex-1" />
      <div className="flex items-center gap-1">
        <Skeleton className="h-8 w-20" />
        <Skeleton className="h-8 w-20" />
      </div>
    </div>
  );
}

/**
 * 懒加载的 EditorToolbar
 * API 与原组件完全一致
 */
export function LazyEditorToolbar(props: EditorToolbarProps) {
  return <EditorToolbarComponent {...props} />;
}
