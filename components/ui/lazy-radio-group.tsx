'use client';

/**
 * 懒加载的 RadioGroup 组件包装器
 *
 * 优化目标:
 * - 减少初始 bundle 大小约 8 KB
 * - 仅在需要时加载 RadioGroup 组件
 * - 提供平滑的加载体验
 *
 * 使用场景:
 * - 单选按钮组（低频使用，4次）
 * - 设置页面、表单选项
 *
 * @performance P2 优化任务 - 策略 1（保守方案）
 */

import * as React from 'react';
import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/skeleton';
import * as RadioGroupPrimitive from '@radix-ui/react-radio-group';

// 类型定义
export type RadioGroupProps = React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Root>;
export type RadioGroupItemProps = React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Item>;

/**
 * RadioGroup 加载骨架屏
 * 显示在 RadioGroup 内容加载过程中
 */
function RadioGroupLoadingSkeleton() {
  return (
    <div className="space-y-2">
      <div className="flex items-center space-x-2">
        <Skeleton className="h-4 w-4 rounded-full" />
        <Skeleton className="h-4 w-24" />
      </div>
      <div className="flex items-center space-x-2">
        <Skeleton className="h-4 w-4 rounded-full" />
        <Skeleton className="h-4 w-24" />
      </div>
      <div className="flex items-center space-x-2">
        <Skeleton className="h-4 w-4 rounded-full" />
        <Skeleton className="h-4 w-24" />
      </div>
    </div>
  );
}

// 懒加载各个组件
const LazyRadioGroupInternal = dynamic(
  () => import('@/components/ui/radio-group').then(mod => mod.RadioGroup),
  { loading: () => <RadioGroupLoadingSkeleton />, ssr: false }
);

const LazyRadioGroupItemInternal = dynamic(
  () => import('@/components/ui/radio-group').then(mod => mod.RadioGroupItem),
  { ssr: false }
);

/**
 * 懒加载的 RadioGroup 组件
 * API 与原组件完全一致
 */
export function LazyRadioGroup(props: RadioGroupProps) {
  return <LazyRadioGroupInternal {...props} />;
}

export function LazyRadioGroupItem(props: RadioGroupItemProps) {
  return <LazyRadioGroupItemInternal {...props} />;
}

// 导出所有组件
export {
  LazyRadioGroup as RadioGroup,
  LazyRadioGroupItem as RadioGroupItem,
};
