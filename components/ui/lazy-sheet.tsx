'use client';

/**
 * 懒加载的 Sheet 组件包装器
 *
 * 优化目标:
 * - 减少初始 bundle 大小约 15 KB
 * - 仅在需要时加载 Sheet 组件
 * - 提供平滑的加载体验
 *
 * 使用场景:
 * - 侧边抽屉面板（低频使用，4次）
 * - 适合在用户交互时才加载
 *
 * @performance P2 优化任务 - 策略 1（保守方案）
 */

import * as React from 'react';
import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/skeleton';
import * as SheetPrimitive from '@radix-ui/react-dialog';

// 类型定义 - 使用 Radix 的原始类型
export type SheetProps = React.ComponentProps<typeof SheetPrimitive.Root>;
export type SheetTriggerProps = React.ComponentProps<typeof SheetPrimitive.Trigger>;
export type SheetContentProps = React.ComponentProps<typeof SheetPrimitive.Content> & {
  side?: 'left' | 'right' | 'top' | 'bottom';
};
export type SheetHeaderProps = React.HTMLAttributes<HTMLDivElement>;
export type SheetTitleProps = React.ComponentProps<typeof SheetPrimitive.Title>;
export type SheetDescriptionProps = React.ComponentProps<typeof SheetPrimitive.Description>;

/**
 * Sheet 加载骨架屏
 * 显示在 Sheet 内容加载过程中
 */
function SheetLoadingSkeleton() {
  return (
    <div className="fixed inset-y-0 right-0 z-50 w-3/4 gap-4 bg-background p-6 shadow-lg sm:w-[540px]">
      <div className="space-y-4">
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <div className="space-y-2 pt-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    </div>
  );
}

// 懒加载各个组件
const LazySheetInternal = dynamic(
  () => import('@/components/ui/sheet').then(mod => mod.Sheet),
  { loading: () => <SheetLoadingSkeleton />, ssr: false }
);

const LazySheetTriggerInternal = dynamic(
  () => import('@/components/ui/sheet').then(mod => mod.SheetTrigger),
  { ssr: false }
);

const LazySheetContentInternal = dynamic(
  () => import('@/components/ui/sheet').then(mod => mod.SheetContent),
  { ssr: false }
);

const LazySheetHeaderInternal = dynamic(
  () => import('@/components/ui/sheet').then(mod => mod.SheetHeader),
  { ssr: false }
);

const LazySheetTitleInternal = dynamic(
  () => import('@/components/ui/sheet').then(mod => mod.SheetTitle),
  { ssr: false }
);

const LazySheetDescriptionInternal = dynamic(
  () => import('@/components/ui/sheet').then(mod => mod.SheetDescription),
  { ssr: false }
);

const LazySheetFooterInternal = dynamic(
  () => import('@/components/ui/sheet').then(mod => mod.SheetFooter),
  { ssr: false }
);

const LazySheetCloseInternal = dynamic(
  () => import('@/components/ui/sheet').then(mod => mod.SheetClose),
  { ssr: false }
);

/**
 * 懒加载的 Sheet 组件
 * API 与原组件完全一致
 */
export function LazySheet(props: SheetProps) {
  return <LazySheetInternal {...props} />;
}

export function LazySheetTrigger(props: SheetTriggerProps) {
  return <LazySheetTriggerInternal {...props} />;
}

export function LazySheetContent(props: SheetContentProps) {
  return <LazySheetContentInternal {...props} />;
}

export function LazySheetHeader(props: SheetHeaderProps) {
  return <LazySheetHeaderInternal {...props} />;
}

export function LazySheetTitle(props: SheetTitleProps) {
  return <LazySheetTitleInternal {...props} />;
}

export function LazySheetDescription(props: SheetDescriptionProps) {
  return <LazySheetDescriptionInternal {...props} />;
}

// 导出所有组件
export {
  LazySheet as Sheet,
  LazySheetTrigger as SheetTrigger,
  LazySheetContent as SheetContent,
  LazySheetHeader as SheetHeader,
  LazySheetTitle as SheetTitle,
  LazySheetDescription as SheetDescription,
};
