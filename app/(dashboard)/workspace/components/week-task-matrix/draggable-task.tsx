/**
 * 可拖拽任务组件
 *
 * 功能:
 * - 包装 MatrixTaskCard 使其可拖拽
 * - 使用 @dnd-kit/core 的 useDraggable
 * - 处理拖拽与点击事件的冲突
 * - 拖拽时显示视觉反馈
 */

'use client';

import { useDraggable } from '@dnd-kit/core';
import { MatrixTaskCard } from './matrix-task-card';
import type { TaskWithQuadrant } from '@/types/workspace';

interface DraggableTaskProps {
  task: TaskWithQuadrant;
  onUpdate: (completedTaskId?: string) => void;
}

export function DraggableTask({ task, onUpdate }: DraggableTaskProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    isDragging,
  } = useDraggable({
    id: task.id,
  });

  // 计算拖拽变换样式
  const style = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
      }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={`
        mb-4 break-inside-avoid w-full cursor-grab active:cursor-grabbing
        transition-opacity duration-200
        ${isDragging ? 'opacity-30' : 'opacity-100'}
      `}
    >
      <MatrixTaskCard
        task={task}
        onUpdate={onUpdate}
        isDragging={isDragging}
      />
    </div>
  );
}
