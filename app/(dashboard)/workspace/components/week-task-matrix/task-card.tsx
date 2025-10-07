/**
 * 任务卡片组件 - 用于艾森豪威尔矩阵
 *
 * 功能:
 * - 显示任务名称、项目、截止时间
 * - 支持拖拽到不同象限
 * - 显示任务状态和优先级
 */

import Link from 'next/link';
import { format, differenceInDays } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import { Clock, AlertCircle, Circle, Loader2 } from 'lucide-react';
import type { TaskWithQuadrant } from '@/types/workspace';

interface TaskCardProps {
  task: TaskWithQuadrant;
}

export function TaskCard({ task }: TaskCardProps) {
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
    <Link
      href={`/projects/${task.project.id}`}
      className="block p-3 bg-gray-800/50 hover:bg-gray-800 border border-gray-700/50 hover:border-gray-600 rounded-lg transition-all cursor-pointer group"
    >
      {/* 任务标题 */}
      <h4 className="text-sm font-medium text-white mb-2 line-clamp-2 group-hover:text-blue-400 transition-colors">
        {task.name}
      </h4>

      {/* 项目信息 */}
      <div className="flex items-center gap-1.5 mb-2">
        <div
          className="w-2 h-2 rounded-full flex-shrink-0"
          style={{ backgroundColor: task.project.color || '#3b82f6' }}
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
          <span className={urgencyLabel.color}>
            {urgencyLabel.text}
          </span>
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
                backgroundColor: `${tag.color || '#3b82f6'}20`,
                color: tag.color || '#3b82f6',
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
    </Link>
  );
}
