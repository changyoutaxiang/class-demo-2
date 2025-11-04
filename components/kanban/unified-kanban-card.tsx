/**
 * 看板任务卡片组件（重构版）
 *
 * 使用统一的 UnifiedTaskCard 组件，配置为看板模式
 *
 * 核心特性:
 * - ✅ 统一UI设计（去除工时、标签，聚焦核心信息）
 * - ✅ 下拉菜单操作（编辑、删除、记事本）
 * - ✅ 动态显示子任务和预算
 * - ✅ 支持 @dnd-kit/sortable 拖拽排序
 * - ✅ 完全复用统一组件逻辑
 * - ✅ React.memo 优化避免不必要重渲染
 */

'use client';

import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { UnifiedTaskCard } from '@/components/task/unified-task-card';
import { adaptKanbanTask } from '@/lib/adapters/task-adapter';
import { KanbanTask } from '@/types';

interface UnifiedKanbanCardProps {
  task: KanbanTask; // ✅ 使用具体类型（替代any）
  isKeyTask?: boolean; // 是否为关键任务
  onEdit?: (task: KanbanTask) => void;
  onDelete?: (taskId: string) => void;
  onClick?: (taskId: string) => void;
  onNotebook?: (taskId: string) => void;
  onUpdate?: () => void;
  onToggleKeyTask?: (taskId: string) => void; // 标记/取消关键任务
}

// 组件定义在前面，React.memo 在后面

/**
 * 看板任务卡片组件（适配器）
 *
 * 将看板任务数据适配为 TaskCardData，并使用统一组件渲染
 * 同时集成 @dnd-kit/sortable 的拖拽功能
 *
 * ✅ 使用 React.memo 优化渲染性能，避免不必要的重渲染
 */
const UnifiedKanbanCardBase = function UnifiedKanbanCardBase({
  task,
  isKeyTask,
  onEdit,
  onDelete,
  onClick,
  onNotebook,
  onUpdate,
  onToggleKeyTask,
}: UnifiedKanbanCardProps) {
  // 集成 @dnd-kit/sortable 拖拽
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  /**
   * 处理卡片点击
   */
  const handleClick = () => {
    onClick?.(task.id);
  };

  /**
   * 处理编辑
   */
  const handleEdit = () => {
    onEdit?.(task);
  };

  /**
   * 处理删除
   */
  const handleDelete = () => {
    onDelete?.(task.id);
  };

  /**
   * 处理记事本
   */
  const handleNotebook = () => {
    onNotebook?.(task.id);
  };

  /**
   * 处理标记/取消关键任务
   */
  const handleToggleKeyTask = () => {
    onToggleKeyTask?.(task.id);
  };

  // 适配数据格式为 TaskCardData
  const cardData = adaptKanbanTask(task);

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
    >
      <UnifiedTaskCard
        task={cardData}
        variant="kanban"
        isDragging={isDragging}
        isKeyTask={isKeyTask}
        onClick={handleClick}
        onUpdate={onUpdate}
        onEdit={handleEdit}
        onDelete={handleDelete}
        onNotebook={handleNotebook}
        onToggleKeyTask={handleToggleKeyTask}
      />
    </div>
  );
};

// ✅ 使用 React.memo 优化渲染性能，避免 React 错误 #185
export const UnifiedKanbanCard = React.memo(UnifiedKanbanCardBase, (prevProps, nextProps) => {
  // 自定义比较函数：只在关键属性变化时才重新渲染
  // 注意：必须包含 isKeyTask，否则乐观更新不会触发重渲染
  return (
    prevProps.task.id === nextProps.task.id &&
    prevProps.task.name === nextProps.task.name &&
    prevProps.task.status === nextProps.task.status &&
    prevProps.task.priority === nextProps.task.priority &&
    prevProps.isKeyTask === nextProps.isKeyTask  // ✅ 关键：包含关键任务状态
  );
});
