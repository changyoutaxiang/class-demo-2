/**
 * 可拖拽任务卡片组件
 *
 * 功能:
 * - 包装 TaskCard 组件使其可拖拽
 * - 使用 @dnd-kit/sortable 提供拖拽能力
 * - 拖拽时显示视觉反馈
 */

import { useDraggable } from '@dnd-kit/core';
import Link from 'next/link';
import { format, differenceInDays } from 'date-fns';
import { Clock, AlertCircle, Circle, Loader2 } from 'lucide-react';
import type { TaskWithQuadrant } from '@/types/workspace';

interface DraggableTaskProps {
  task: TaskWithQuadrant;
}

export function DraggableTask({ task }: DraggableTaskProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    isDragging,
  } = useDraggable({
    id: task.id,
  });

  const style = transform ? {
    transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
    opacity: isDragging ? 0.5 : 1,
  } : {
    opacity: isDragging ? 0.5 : 1,
  };

  // 计算距离截止日期的天数
  const daysUntilDue = differenceInDays(new Date(task.dueDate), new Date());

  // 获取状态颜色和图标
  const getStatusConfig = (status: string) => {
    switch (status) {
      case 'todo':
        return { icon: Circle, color: 'text-gray-400', label: '待办' };
      case 'in_progress':
        return { icon: Loader2, color: 'text-blue-400', label: '进行中' };
      case 'blocked':
        return { icon: AlertCircle, color: 'text-red-400', label: '阻塞' };
      default:
        return { icon: Circle, color: 'text-gray-400', label: status };
    }
  };

  // 获取紧急程度标签
  const getUrgencyLabel = (days: number) => {
    if (days < 0) return { text: '已逾期', color: 'text-red-400' };
    if (days === 0) return { text: '今天', color: 'text-red-400' };
    if (days === 1) return { text: '明天', color: 'text-orange-400' };
    if (days <= 2) return { text: `${days}天后`, color: 'text-yellow-400' };
    return { text: `${days}天后`, color: 'text-gray-400' };
  };

  const statusConfig = getStatusConfig(task.status);
  const urgencyLabel = getUrgencyLabel(daysUntilDue);
  const StatusIcon = statusConfig.icon;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`p-3 bg-gray-800/50 hover:bg-gray-800 border border-gray-700/50 hover:border-gray-600 rounded-lg transition-all cursor-grab active:cursor-grabbing group ${
        isDragging ? 'z-50 shadow-lg' : ''
      }`}
    >
      {/* 任务标题 - 点击跳转 */}
      <Link
        href={`/projects/${task.project.id}`}
        className="block"
        onClick={(e) => {
          // 阻止拖拽时的链接跳转
          if (isDragging) {
            e.preventDefault();
          }
        }}
      >
        <h4 className="text-sm font-medium text-white mb-2 line-clamp-2 group-hover:text-blue-400 transition-colors">
          {task.name}
        </h4>
      </Link>

      {/* 项目信息 */}
      <div className="flex items-center gap-1.5 mb-2">
        <div
          className="w-2 h-2 rounded-full flex-shrink-0"
          style={{ backgroundColor: task.project.color }}
        />
        <span className="text-xs text-gray-400 truncate">
          {task.project.name}
        </span>
      </div>

      {/* 底部信息栏 */}
      <div className="flex items-center justify-between text-xs">
        {/* 截止时间 */}
        <div className="flex items-center gap-1">
          <Clock className="w-3 h-3 text-gray-500" />
          <span className={urgencyLabel.color}>{urgencyLabel.text}</span>
        </div>

        {/* 任务状态 */}
        <div className={`flex items-center gap-1 ${statusConfig.color}`}>
          <StatusIcon className="w-3 h-3" />
          <span>{statusConfig.label}</span>
        </div>
      </div>

      {/* 标签 */}
      {task.tags && task.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {task.tags.slice(0, 2).map((tag) => (
            <span
              key={tag.id}
              className="px-1.5 py-0.5 text-xs rounded"
              style={{
                backgroundColor: `${tag.color}20`,
                color: tag.color,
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

      {/* 预计工时 */}
      {task.estimatedHours && (
        <div className="text-xs text-gray-500 mt-2">
          预计 {task.estimatedHours}h
        </div>
      )}
    </div>
  );
}
