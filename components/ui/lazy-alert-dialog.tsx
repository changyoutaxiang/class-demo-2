'use client';

/**
 * 懒加载的 AlertDialog 组件包装器
 *
 * 优化目标:
 * - 减少初始 bundle 大小约 12 KB
 * - 仅在需要时加载 AlertDialog 组件
 * - 提供平滑的加载体验
 *
 * 使用场景:
 * - 确认对话框（低频使用，2次）
 * - 用户操作二次确认（删除、退出等危险操作）
 *
 * @performance P2 优化任务 - 策略 1（保守方案）
 */

import * as React from 'react';
import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/skeleton';
import * as AlertDialogPrimitive from '@radix-ui/react-alert-dialog';

// 类型定义 - 使用 Radix 的原始类型
export type AlertDialogProps = React.ComponentProps<typeof AlertDialogPrimitive.Root>;
export type AlertDialogTriggerProps = React.ComponentProps<typeof AlertDialogPrimitive.Trigger>;
export type AlertDialogContentProps = React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Content>;
export type AlertDialogHeaderProps = React.HTMLAttributes<HTMLDivElement>;
export type AlertDialogTitleProps = React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Title>;
export type AlertDialogDescriptionProps = React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Description>;
export type AlertDialogActionProps = React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Action>;
export type AlertDialogCancelProps = React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Cancel>;

/**
 * AlertDialog 加载骨架屏
 * 显示在 AlertDialog 内容加载过程中
 */
function AlertDialogLoadingSkeleton() {
  return (
    <div className="fixed left-[50%] top-[50%] z-50 w-full max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 bg-background p-6 shadow-lg sm:rounded-lg">
      <div className="space-y-4">
        <Skeleton className="h-6 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <div className="flex justify-end gap-2 pt-4">
          <Skeleton className="h-10 w-24" />
          <Skeleton className="h-10 w-24" />
        </div>
      </div>
    </div>
  );
}

// 懒加载各个组件
const LazyAlertDialogInternal = dynamic(
  () => import('@/components/ui/alert-dialog').then(mod => mod.AlertDialog),
  { loading: () => <AlertDialogLoadingSkeleton />, ssr: false }
);

const LazyAlertDialogTriggerInternal = dynamic(
  () => import('@/components/ui/alert-dialog').then(mod => mod.AlertDialogTrigger),
  { ssr: false }
);

const LazyAlertDialogContentInternal = dynamic(
  () => import('@/components/ui/alert-dialog').then(mod => mod.AlertDialogContent),
  { ssr: false }
);

const LazyAlertDialogHeaderInternal = dynamic(
  () => import('@/components/ui/alert-dialog').then(mod => mod.AlertDialogHeader),
  { ssr: false }
);

const LazyAlertDialogTitleInternal = dynamic(
  () => import('@/components/ui/alert-dialog').then(mod => mod.AlertDialogTitle),
  { ssr: false }
);

const LazyAlertDialogDescriptionInternal = dynamic(
  () => import('@/components/ui/alert-dialog').then(mod => mod.AlertDialogDescription),
  { ssr: false }
);

const LazyAlertDialogFooterInternal = dynamic(
  () => import('@/components/ui/alert-dialog').then(mod => mod.AlertDialogFooter),
  { ssr: false }
);

const LazyAlertDialogActionInternal = dynamic(
  () => import('@/components/ui/alert-dialog').then(mod => mod.AlertDialogAction),
  { ssr: false }
);

const LazyAlertDialogCancelInternal = dynamic(
  () => import('@/components/ui/alert-dialog').then(mod => mod.AlertDialogCancel),
  { ssr: false }
);

/**
 * 懒加载的 AlertDialog 组件
 * API 与原组件完全一致
 */
export function LazyAlertDialog(props: AlertDialogProps) {
  return <LazyAlertDialogInternal {...props} />;
}

export function LazyAlertDialogTrigger(props: AlertDialogTriggerProps) {
  return <LazyAlertDialogTriggerInternal {...props} />;
}

export function LazyAlertDialogContent(props: AlertDialogContentProps) {
  return <LazyAlertDialogContentInternal {...props} />;
}

export function LazyAlertDialogHeader(props: AlertDialogHeaderProps) {
  return <LazyAlertDialogHeaderInternal {...props} />;
}

export function LazyAlertDialogTitle(props: AlertDialogTitleProps) {
  return <LazyAlertDialogTitleInternal {...props} />;
}

export function LazyAlertDialogDescription(props: AlertDialogDescriptionProps) {
  return <LazyAlertDialogDescriptionInternal {...props} />;
}

export function LazyAlertDialogAction(props: AlertDialogActionProps) {
  return <LazyAlertDialogActionInternal {...props} />;
}

export function LazyAlertDialogCancel(props: AlertDialogCancelProps) {
  return <LazyAlertDialogCancelInternal {...props} />;
}

export function LazyAlertDialogFooter(props: React.HTMLAttributes<HTMLDivElement>) {
  return <LazyAlertDialogFooterInternal {...props} />;
}

// 导出所有组件
export {
  LazyAlertDialog as AlertDialog,
  LazyAlertDialogTrigger as AlertDialogTrigger,
  LazyAlertDialogContent as AlertDialogContent,
  LazyAlertDialogHeader as AlertDialogHeader,
  LazyAlertDialogTitle as AlertDialogTitle,
  LazyAlertDialogDescription as AlertDialogDescription,
  LazyAlertDialogFooter as AlertDialogFooter,
  LazyAlertDialogAction as AlertDialogAction,
  LazyAlertDialogCancel as AlertDialogCancel,
};
