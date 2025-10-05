/**
 * 优化后的任务卡片组件 - 艾森豪威尔矩阵专用
 *
 * 核心改进:
 * - ✅ 优先级彩色圆点指示器
 * - ✅ 快速完成按钮(悬停显示)
 * - ✅ 点击打开任务详情对话框
 * - ✅ 项目组名称显示
 * - ✅ React.memo性能优化
 * - ✅ 改进的悬停效果
 *
 * 设计理念: 快速决策 + 即时行动
 */

'use client';

import React, { useState } from 'react';
import { Clock, GripVertical } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { TaskDetailDialog } from '@/components/task/task-detail-dialog';
import { QuickCompleteButton } from './quick-complete-button';
import { cn } from '@/lib/utils';
import type { TaskWithQuadrant } from '@/types/workspace';
import {
  getStatusConfig,
  getUrgencyLabel,
  getPriorityColor,
  canQuickComplete,
  formatHours,
} from './utils';

interface MatrixTaskCardProps {
  task: TaskWithQuadrant;
  onUpdate: (completedTaskId?: string) => void;
  isDragging?: boolean;
}

/**
 * 任务卡片组件
 *
 * 使用React.memo优化性能,只在关键属性变化时重新渲染
 */
export const MatrixTaskCard = React.memo(function MatrixTaskCard({
  task,
  onUpdate,
  isDragging = false,
}: MatrixTaskCardProps) {
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // 获取配置
  const statusConfig = getStatusConfig(task.status);
  const urgencyLabel = getUrgencyLabel(task.dueDate);
  const priorityColor = getPriorityColor(task.priority);
  const StatusIcon = statusConfig.icon;

  /**
   * 处理卡片点击 - 打开任务详情对话框
   */
  const handleCardClick = (e: React.MouseEvent) => {
    // 在拖拽时不响应点击
    if (isDragging) {
      e.preventDefault();
      return;
    }

    // 如果点击的是按钮,不打开详情
    if ((e.target as HTMLElement).closest('button')) {
      return;
    }

    setIsDetailOpen(true);
  };

  /**
   * 处理任务完成后的回调
   */
  const handleTaskComplete = () => {
    // 立即乐观更新：从UI中移除任务
    onUpdate(task.id);
    // 延迟关闭对话框，等待动画
    setTimeout(() => {
      setIsDetailOpen(false);
    }, 300);
  };

  /**
   * 处理详情对话框更新
   */
  const handleDetailUpdate = () => {
    onUpdate();
  };

  return (
    <>
      {/* 任务卡片 */}
      <div
        className={cn(
          'group relative p-3 rounded-lg transition-all duration-200',
          'bg-gray-800/50 border border-gray-700/50',
          'hover:bg-gray-800 hover:border-gray-600 hover:shadow-lg hover:-translate-y-0.5',
          'cursor-pointer select-none',
          isDragging && 'opacity-80 shadow-2xl scale-105 cursor-grabbing'
        )}
        onClick={handleCardClick}
      >
        {/* 右上角按钮组: 快速完成 + 拖拽手柄 */}
        <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {/* 快速完成按钮 */}
          {canQuickComplete(task.status) && (
            <QuickCompleteButton
              taskId={task.id}
              taskName={task.name}
              onComplete={handleTaskComplete}
            />
          )}

          {/* 拖拽手柄 */}
          <div className="opacity-40" aria-label="拖拽手柄">
            <GripVertical className="w-4 h-4 text-gray-400" />
          </div>
        </div>

        {/* 头部: 优先级圆点 + 标题 */}
        <div className="flex items-start gap-2 mb-2 pr-16">
          {/* 优先级圆点指示器 */}
          <div
            className={cn('w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0', priorityColor)}
            title={`优先级: ${task.priority}`}
            aria-label={`优先级: ${task.priority}`}
          />

          {/* 任务标题 */}
          <h4 className="flex-1 text-sm font-medium text-white line-clamp-2 group-hover:text-blue-400 transition-colors">
            {task.name}
          </h4>
        </div>

        {/* 项目信息 + 项目组 */}
        <div className="flex items-center gap-1.5 mb-2">
          {/* 项目颜色点 */}
          <div
            className="w-2 h-2 rounded-full flex-shrink-0"
            style={{ backgroundColor: task.project.color || '#6b7280' }}
            aria-hidden="true"
          />

          {/* 项目名称 */}
          <span className="text-xs text-gray-400 truncate">
            {task.project.name}
            {task.project.groupName && (
              <span className="text-gray-500"> • {task.project.groupName}</span>
            )}
          </span>
        </div>

        {/* 底部信息栏: 紧急度 + 状态 + 工时 */}
        <div className="flex items-center justify-between text-xs">
          {/* 截止时间 - 紧急程度 */}
          <div className="flex items-center gap-1">
            <Clock className="w-3 h-3 text-gray-500" aria-hidden="true" />
            <span className={urgencyLabel.color}>{urgencyLabel.text}</span>
          </div>

          {/* 右侧: 状态 + 工时 */}
          <div className="flex items-center gap-2">
            {/* 任务状态 */}
            <div className={cn('flex items-center gap-1', statusConfig.color)}>
              <StatusIcon className="w-3 h-3" aria-hidden="true" />
              <span>{statusConfig.label}</span>
            </div>

            {/* 预计工时 */}
            {task.estimatedHours && (
              <span className="text-gray-500">
                {formatHours(task.estimatedHours)}
              </span>
            )}
          </div>
        </div>

        {/* 标签 - 可选,最多显示2个 */}
        {task.tags && task.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {task.tags.slice(0, 2).map((tag) => (
              <span
                key={tag.id}
                className="px-1.5 py-0.5 text-xs rounded"
                style={{
                  backgroundColor: `${tag.color || '#6b7280'}20`,
                  color: tag.color || '#9ca3af',
                }}
              >
                {tag.name}
              </span>
            ))}
            {task.tags.length > 2 && (
              <span className="px-1.5 py-0.5 text-xs text-gray-500">
                +{task.tags.length - 2}
              </span>
            )}
          </div>
        )}
      </div>

      {/* 任务详情对话框 - 完全复用现有组件 */}
      <TaskDetailDialog
        open={isDetailOpen}
        onOpenChange={setIsDetailOpen}
        taskId={task.id}
        onUpdate={handleDetailUpdate}
      />
    </>
  );
}, (prevProps, nextProps) => {
  // 自定义比较函数: 只在关键属性变化时才重新渲染
  return (
    prevProps.task.id === nextProps.task.id &&
    prevProps.task.name === nextProps.task.name &&
    prevProps.task.status === nextProps.task.status &&
    prevProps.task.priority === nextProps.task.priority &&
    prevProps.task.dueDate === nextProps.task.dueDate &&
    prevProps.task.estimatedHours === nextProps.task.estimatedHours &&
    prevProps.task.project.name === nextProps.task.project.name &&
    prevProps.task.project.groupName === nextProps.task.project.groupName &&
    prevProps.task.project.color === nextProps.task.project.color &&
    prevProps.isDragging === nextProps.isDragging
  );
});
