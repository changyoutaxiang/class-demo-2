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
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { useRouter } from 'next/navigation';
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
  const router = useRouter();

  /**
   * 处理快速完成（真正的乐观更新）
   */
  const handleQuickComplete = async () => {
    if (!canQuickComplete(task.status)) return;

    // 🎯 乐观更新：立即从UI移除（不等待API响应）
    onUpdate(task.id);

    try {
      // 后台调用API更新数据库
      const response = await fetch(`/api/tasks/${task.id}/quick-complete`, {
        method: 'PATCH',
      });

      if (!response.ok) {
        throw new Error('快速完成失败');
      }

      // ✅ API 成功后才刷新服务器数据，确保数据库已更新
      // 延迟 500ms 刷新，给数据库足够的时间完成事务
      setTimeout(() => {
        router.refresh();
      }, 500);
    } catch (error) {
      console.error('快速完成任务失败:', error);
      // API失败时刷新数据恢复状态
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
