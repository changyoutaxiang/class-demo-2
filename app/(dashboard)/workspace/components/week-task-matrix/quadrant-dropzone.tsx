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
        p-4 transition-all rounded-lg
        ${isOver ? `${colors.hoverBorder} ${colors.hoverBg} border` : ''}
      `}
    >
      {/* 标题 - 带顶部颜色条 */}
      <div className="flex items-center gap-2 mb-2">
        <div className={`w-1 h-4 rounded-full ${colors.bg.replace('/10', '')}`}></div>
        <h3 className={`text-sm font-semibold ${colors.text}`}>
          {title}
          <span className="ml-2 text-xs text-gray-400">
            ({tasks.length})
          </span>
        </h3>
      </div>
      <p className="text-xs text-gray-500 mb-3 ml-6">{description}</p>

      {/* 任务列表 - 响应式双列瀑布布局 */}
      <div className="columns-1 md:columns-2 gap-4 min-h-[100px]">
        {tasks.length === 0 ? (
          <p className="text-center py-8 text-sm text-gray-400 break-inside-avoid w-full">
            {isOver ? '释放以放置任务' : '暂无任务'}
          </p>
        ) : (
          tasks.map((task) => <DraggableTask key={task.id} task={task} onUpdate={onUpdate} />)
        )}
      </div>
    </div>
  );
}
