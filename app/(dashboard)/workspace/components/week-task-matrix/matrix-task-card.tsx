/**
 * 矩阵任务卡片组件 - 艾森豪威尔矩阵专用（重构版）
 *
 * 使用统一的 UnifiedTaskCard 组件，配置为矩阵模式
 *
 * 核心特性:
 * - ✅ 统一UI设计（去除工时、标签，聚焦核心信息）
 * - ✅ 快速完成按钮（悬停显示）
 * - ✅ 动态显示子任务和预算
 * - ✅ 完全复用统一组件逻辑
 */

'use client';

import React from 'react';
import { UnifiedTaskCard } from '@/components/task/unified-task-card';
import { adaptTaskWithQuadrant } from '@/lib/adapters/task-adapter';
import type { TaskWithQuadrant } from '@/types/workspace';
import { QuickCompleteButton } from './quick-complete-button';
import { canQuickComplete } from './utils';

interface MatrixTaskCardProps {
  task: TaskWithQuadrant;
  onUpdate: (completedTaskId?: string) => void;
  isDragging?: boolean;
}

/**
 * 矩阵任务卡片组件（适配器）
 *
 * 将 TaskWithQuadrant 数据适配为 StandardTask，并使用统一组件渲染
 */
export const MatrixTaskCard = React.memo(function MatrixTaskCard({
  task,
  onUpdate,
  isDragging = false,
}: MatrixTaskCardProps) {
  /**
   * 处理快速完成
   */
  const handleQuickComplete = async () => {
    if (!canQuickComplete(task.status)) return;

    try {
      // 调用快速完成API
      const response = await fetch(`/api/tasks/${task.id}/quick-complete`, {
        method: 'PATCH',
      });

      if (!response.ok) {
        throw new Error('快速完成失败');
      }

      // 乐观更新：立即从UI移除
      onUpdate(task.id);
    } catch (error) {
      console.error('快速完成任务失败:', error);
      // 刷新数据以恢复状态
      onUpdate();
    }
  };

  /**
   * 处理任务更新
   */
  const handleUpdate = () => {
    onUpdate();
  };

  // 适配数据格式
  const standardTask = adaptTaskWithQuadrant(task);

  return (
    <UnifiedTaskCard
      task={standardTask}
      variant="matrix"
      isDragging={isDragging}
      onUpdate={handleUpdate}
      onQuickComplete={handleQuickComplete}
    />
  );
});
