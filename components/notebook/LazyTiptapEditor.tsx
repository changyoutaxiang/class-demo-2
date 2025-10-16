'use client';

/**
 * 懒加载的 Tiptap 编辑器包装器
 *
 * 优化目标:
 * - 减少初始bundle大小 ~300 KB
 * - 仅在需要时加载 Tiptap 编辑器和相关依赖
 * - 提供平滑的加载体验
 *
 * 技术细节:
 * - 使用 next/dynamic 实现代码分割
 * - 禁用 SSR (编辑器依赖浏览器 DOM API)
 * - 提供骨架屏改善加载体验
 */

import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/skeleton';
import type { TiptapEditorProps } from './types';

// 懒加载 Tiptap 编辑器组件
const TiptapEditorComponent = dynamic(
  () => import('./TiptapEditor').then(mod => ({ default: mod.TiptapEditor })),
  {
    loading: () => <EditorSkeleton />,
    // 禁用 SSR 原因:
    // 1. Tiptap 编辑器依赖浏览器 DOM API (document, window等)
    // 2. 编辑器状态完全由客户端管理,SSR 无价值
    // 3. 避免 SSR/客户端 hydration 不匹配错误
    ssr: false,
  }
);

/**
 * 编辑器加载骨架屏
 */
function EditorSkeleton() {
  return (
    <div className="space-y-4 p-4">
      <Skeleton className="h-8 w-3/4" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-5/6" />
      <Skeleton className="h-4 w-4/5" />
      <div className="space-y-2 pt-4">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
      </div>
    </div>
  );
}

/**
 * 懒加载的 Tiptap 编辑器
 * API 与原组件完全一致
 */
export function LazyTiptapEditor(props: TiptapEditorProps) {
  return <TiptapEditorComponent {...props} />;
}
