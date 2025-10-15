/**
 * 象限放置区组件
 *
 * 功能:
 * - 作为拖拽目标区域
 * - 显示象限内的任务列表
 * - 支持拖拽进入的视觉反馈
 */

import { useDroppable } from '@dnd-kit/core';
import type { TaskWithQuadrant, Quadrant } from '@/types/workspace';
import { DraggableTask } from './draggable-task';

interface QuadrantDropzoneProps {
  quadrant: Quadrant;
  title: string;
  description: string;
  tasks: TaskWithQuadrant[];
  color: 'red' | 'blue' | 'yellow' | 'gray';
  onUpdate: (completedTaskId?: string) => void;
}

export function QuadrantDropzone({
  quadrant,
  title,
  description,
  tasks,
  color,
  onUpdate,
}: QuadrantDropzoneProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: quadrant,
  });

  // 颜色配置
  const colorConfig = {
    red: {
      border: 'border-red-500/50',
      bg: 'bg-red-500/10',
      text: 'text-red-400',
      hoverBorder: 'border-red-500',
      hoverBg: 'bg-red-500/20',
    },
    blue: {
      border: 'border-blue-500/50',
      bg: 'bg-blue-500/10',
      text: 'text-blue-400',
      hoverBorder: 'border-blue-500',
      hoverBg: 'bg-blue-500/20',
    },
    yellow: {
      border: 'border-yellow-500/50',
      bg: 'bg-yellow-500/10',
      text: 'text-yellow-400',
      hoverBorder: 'border-yellow-500',
      hoverBg: 'bg-yellow-500/20',
    },
    gray: {
      border: 'border-gray-500/50',
      bg: 'bg-gray-500/10',
      text: 'text-gray-400',
      hoverBorder: 'border-gray-500',
      hoverBg: 'bg-gray-500/20',
    },
  };

  const colors = colorConfig[color];

  return (
    <div
      ref={setNodeRef}
      className={`
        border rounded-lg p-4 transition-all
        ${colors.border} ${colors.bg}
        ${isOver ? `${colors.hoverBorder} ${colors.hoverBg} scale-[1.02]` : ''}
      `}
    >
      {/* 标题 */}
      <h3 className={`text-sm font-semibold ${colors.text} mb-2`}>
        {title}
        <span className="ml-2 text-xs text-gray-400">
          ({tasks.length})
        </span>
      </h3>
      <p className="text-xs text-gray-500 mb-3">{description}</p>

      {/* 任务列表 - 响应式双列瀑布布局 */}
      <div className="columns-1 lg:columns-2 gap-4 min-h-[100px]">
        {tasks.length === 0 ? (
          <div className="col-span-full flex items-center justify-center py-8">
            <p className="text-center text-sm text-gray-400">
              {isOver ? '释放以放置任务' : '暂无任务'}
            </p>
          </div>
        ) : (
          tasks.map((task: any) => <DraggableTask key={task.id} task={task} onUpdate={onUpdate} />)
        )}
      </div>
    </div>
  );
}
