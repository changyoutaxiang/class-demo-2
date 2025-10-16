'use client';

/**
 * 懒加载的 Markdown 预览组件包装器
 *
 * 优化目标:
 * - 减少初始bundle大小
 * - 仅在需要时加载 react-markdown 和相关依赖
 * - 提供平滑的加载体验
 *
 * 技术细节:
 * - 使用 next/dynamic 实现代码分割
 * - 启用 SSR (Markdown 渲染是纯函数)
 * - 提供骨架屏改善加载体验
 */

import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/skeleton';
import type { MarkdownPreviewProps } from './types';

// 懒加载 Markdown 预览组件
const MarkdownPreviewComponent = dynamic(
  () => import('./MarkdownPreview').then(mod => ({ default: mod.default })),
  {
    loading: () => <PreviewSkeleton />,
    // 启用 SSR 原因:
    // 1. Markdown 渲染是纯函数,无浏览器 API 依赖
    // 2. 预览内容可以被搜索引擎索引 (SEO 友好)
    // 3. 首屏内容更快展示 (无需等待 JS 加载)
    ssr: true,
  }
);

/**
 * 预览加载骨架屏
 */
function PreviewSkeleton() {
  return (
    <div className="prose prose-zinc dark:prose-invert max-w-none space-y-4">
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
 * 懒加载的 Markdown 预览
 * API 与原组件完全一致
 */
export function LazyMarkdownPreview(props: MarkdownPreviewProps) {
  return <MarkdownPreviewComponent {...props} />;
}
