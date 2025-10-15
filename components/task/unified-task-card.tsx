/**
 * 统一任务卡片组件
 *
 * 用于艾森豪威尔矩阵和看板视图的统一任务展示
 *
 * 核心特性:
 * - ✅ 去除工时和标签信息，聚焦核心数据
 * - ✅ 动态显示：子任务和预算按需显示
 * - ✅ 两种模式：matrix（紧凑）/ kanban（标准）
 * - ✅ 统一交互：点击详情、拖拽、快速完成
 * - ✅ 性能优化：React.memo + 自定义比较
 */

'use client';

import React, { useState } from 'react';
import { Clock, GripVertical, MoreVertical } from 'lucide-react';
import { TaskDetailDialog } from '@/components/task/task-detail-dialog';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { useTimezone } from '@/lib/hooks/useTimezone';

/**
 * 标准任务接口
 */
export interface StandardTask {
  id: string;
  name: string;
  description?: string | null;
  status: 'planning' | 'todo' | 'in_progress' | 'done' | 'blocked' | 'pending' | 'cancelled';
  priority: 'urgent' | 'high' | 'medium' | 'low';
  dueDate?: string | null;
  owner?: string | null;

  // 项目信息
  project: {
    id: string;
    name: string;
    color?: string | null;
    groupName?: string;
  };

  // 可选：子任务
  subtask_count?: number | null;
  completed_subtasks?: number | null;

  // 可选：预算
  estimated_cost?: number | null;
  actual_cost?: number | null;
}

interface UnifiedTaskCardProps {
  task: StandardTask;
  variant: 'matrix' | 'kanban';
  isDragging?: boolean;

  // 交互回调
  onClick?: () => void;
  onUpdate?: () => void;
  onQuickComplete?: () => void; // 快速完成（矩阵模式）
  onEdit?: () => void;          // 编辑（看板模式）
  onDelete?: () => void;        // 删除（看板模式）
  onNotebook?: () => void;      // 记事本（看板模式）
}

/**
 * 获取优先级配置
 */
const getPriorityConfig = (priority: string) => {
  const configs: Record<string, { dot: string; text: string; label: string }> = {
    urgent: { dot: 'bg-red-500', text: 'text-red-400', label: '紧急' },
    high: { dot: 'bg-orange-500', text: 'text-orange-400', label: '高' },
    medium: { dot: 'bg-yellow-500', text: 'text-yellow-400', label: '中' },
    low: { dot: 'bg-green-500', text: 'text-green-400', label: '低' },
  };
  return configs[priority] || configs.medium;
};

/**
 * 获取紧急度标签
 * @param dueDate 截止日期
 * @param timezone 用户时区
 */
const getUrgencyLabel = (dueDate?: string | null, timezone?: string) => {
  if (!dueDate) return { text: '无截止', color: 'text-gray-500' };

  // 使用用户时区创建日期对象
  const tz = timezone || 'Asia/Shanghai';

  // 获取当前日期的午夜时间(自然日开始)
  const nowInTz = new Date(new Date().toLocaleString('en-US', { timeZone: tz }));
  const todayStart = new Date(nowInTz.getFullYear(), nowInTz.getMonth(), nowInTz.getDate());

  // 获取截止日期的午夜时间(自然日开始)
  const dueInTz = new Date(new Date(dueDate).toLocaleString('en-US', { timeZone: tz }));
  const dueStart = new Date(dueInTz.getFullYear(), dueInTz.getMonth(), dueInTz.getDate());

  // 计算自然日差值
  const diff = Math.floor((dueStart.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24));

  if (diff < 0) return { text: '已逾期', color: 'text-red-400' };
  if (diff === 0) return { text: '今天', color: 'text-red-400' };
  if (diff === 1) return { text: '明天', color: 'text-orange-400' };
  if (diff <= 3) return { text: `${diff}天后`, color: 'text-yellow-400' };
  if (diff <= 7) return { text: '本周', color: 'text-blue-400' };
  return { text: '较远', color: 'text-gray-400' };
};

/**
 * 格式化预算显示
 */
const formatBudget = (amount?: number | null): string => {
  if (!amount) return '0';
  if (amount >= 10000) return `${(amount / 10000).toFixed(1)}W`;
  if (amount >= 1000) return `${(amount / 1000).toFixed(1)}K`;
  return amount.toString();
};

/**
 * 统一任务卡片组件
 */
export const UnifiedTaskCard = React.memo(function UnifiedTaskCard({
  task,
  variant,
  isDragging = false,
  onClick,
  onUpdate,
  onQuickComplete,
  onEdit,
  onDelete,
  onNotebook,
}: UnifiedTaskCardProps) {
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // 获取用户时区设置
  const { currentTimezone } = useTimezone();

  const priorityConfig = getPriorityConfig(task.priority);
  const urgencyLabel = getUrgencyLabel(task.dueDate, currentTimezone);

  // 判断是否有子任务和预算
  const hasSubtasks = task.subtask_count && task.subtask_count > 0;
  const hasBudget = task.estimated_cost || task.actual_cost;
  const hasBottomSection = hasSubtasks || hasBudget;

  // 子任务进度计算
  const subtaskProgress = hasSubtasks
    ? ((task.completed_subtasks || 0) / task.subtask_count!) * 100
    : 0;

  /**
   * 处理卡片点击
   */
  const handleCardClick = (e: React.MouseEvent) => {
    if (isDragging) {
      e.preventDefault();
      return;
    }

    // 如果点击的是按钮，不打开详情
    if ((e.target as HTMLElement).closest('button')) {
      return;
    }

    if (onClick) {
      onClick();
    } else {
      setIsDetailOpen(true);
    }
  };

  /**
   * 处理任务更新
   */
  const handleTaskUpdate = () => {
    onUpdate?.();
  };

  /**
   * 处理任务完成
   */
  const handleTaskComplete = () => {
    onQuickComplete?.();
    setTimeout(() => {
      setIsDetailOpen(false);
    }, 300);
  };

  return (
    <>
      <div
        className={cn(
          'group relative rounded-lg transition-all duration-200',
          'bg-gray-800/50 border border-gray-700/50',
          'hover:bg-gray-800 hover:border-gray-600 hover:shadow-lg hover:-translate-y-0.5',
          'cursor-pointer select-none',
          variant === 'matrix' ? 'p-3' : 'p-3',
          isDragging && 'opacity-80 shadow-2xl scale-105 cursor-grabbing'
        )}
        onClick={handleCardClick}
      >
        {/* 区域1: 标题 + 项目信息 */}
        <div className="space-y-2">
          {/* 标题行 */}
          <div className="flex items-start gap-2">
            {/* 优先级圆点 */}
            <div
              className={cn('w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0', priorityConfig.dot)}
              title={`优先级: ${priorityConfig.label}`}
              aria-label={`优先级: ${priorityConfig.label}`}
            />

            {/* 任务标题 */}
            <h4 className="flex-1 text-sm font-medium text-white line-clamp-1 group-hover:text-blue-400 transition-colors">
              {task.name}
            </h4>

            {/* 右上角菜单 */}
            <div className="flex items-center gap-1">
              {/* 看板模式：下拉菜单 */}
              {variant === 'kanban' && (onEdit || onDelete || onNotebook) && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 text-gray-400 hover:text-white opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <MoreVertical className="h-3 w-3" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="bg-gray-800 border-gray-700">
                    {onEdit && (
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          onEdit();
                        }}
                        className="text-white hover:bg-gray-700"
                      >
                        编辑
                      </DropdownMenuItem>
                    )}
                    {onNotebook && (
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          onNotebook();
                        }}
                        className="text-white hover:bg-gray-700"
                      >
                        记事本
                      </DropdownMenuItem>
                    )}
                    {onDelete && (
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          onDelete();
                        }}
                        className="text-red-400 hover:bg-gray-700"
                      >
                        删除
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}

              {/* 拖拽手柄 */}
              <div className="opacity-0 group-hover:opacity-40 transition-opacity" aria-label="拖拽手柄">
                <GripVertical className="w-4 h-4 text-gray-400" />
              </div>
            </div>
          </div>

          {/* 项目信息行 */}
          <div className="flex items-center gap-1.5">
            {/* 项目颜色点 */}
            <div
              className="w-2 h-2 rounded-full flex-shrink-0"
              style={{ backgroundColor: task.project.color || '#6b7280' }}
              aria-hidden="true"
            />

            {/* 项目名称 + 项目组 */}
            <span className="text-xs text-gray-400 truncate">
              {task.project.name}
              {task.project.groupName && (
                <span className="text-gray-500"> · {task.project.groupName}</span>
              )}
            </span>
          </div>
        </div>

        {/* 区域2: 描述（仅看板模式） */}
        {variant === 'kanban' && task.description && (
          <>
            <div className="border-t border-gray-700/50 my-2" />
            <p className="text-xs text-gray-400 line-clamp-2">
              {task.description}
            </p>
          </>
        )}

        {/* 区域3: 元数据行 */}
        <div className="border-t border-gray-700/50 mt-2 pt-2">
          <div className={cn(
            'flex items-center text-xs',
            variant === 'matrix' ? 'gap-3' : 'gap-4'
          )}>
            {/* 优先级 */}
            <span className={priorityConfig.text}>
              {priorityConfig.label}
            </span>

            {/* 截止日期 */}
            <div className="flex items-center gap-1">
              <Clock className="w-3 h-3 text-gray-500" aria-hidden="true" />
              <span className={urgencyLabel.color}>{urgencyLabel.text}</span>
            </div>

            {/* 负责人 */}
            {task.owner && (
              <span className="text-gray-400 truncate">
                👤 {task.owner}
              </span>
            )}
          </div>
        </div>

        {/* 区域4+5: 进度 + 预算（按需显示）*/}
        {hasBottomSection && (
          <div className="border-t border-gray-700/50 mt-2 pt-2 space-y-2">
            {/* 子任务进度 */}
            {hasSubtasks && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  {variant === 'matrix' ? (
                    // 矩阵模式：紧凑格式
                    <span className="text-gray-300">
                      {task.completed_subtasks || 0}/{task.subtask_count}
                    </span>
                  ) : (
                    // 看板模式：详细格式
                    <>
                      <span className="text-gray-400">子任务</span>
                      <span className="text-gray-300">
                        {task.completed_subtasks || 0}/{task.subtask_count} ({Math.round(subtaskProgress)}%)
                      </span>
                    </>
                  )}
                </div>
                <div className="h-1 bg-gray-900 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 transition-all"
                    style={{ width: `${subtaskProgress}%` }}
                  />
                </div>
              </div>
            )}

            {/* 预算信息 */}
            {hasBudget && (
              <div className="text-xs">
                {variant === 'matrix' ? (
                  // 矩阵模式：紧凑格式
                  <span className="text-gray-400">
                    💰 ¥{formatBudget(task.actual_cost)}/¥{formatBudget(task.estimated_cost)}
                  </span>
                ) : (
                  // 看板模式：详细格式
                  <div className="flex items-center justify-between">
                    {task.estimated_cost && (
                      <span className="text-blue-400">
                        预估 ¥{task.estimated_cost.toLocaleString()}
                      </span>
                    )}
                    {task.actual_cost && (
                      <span className="text-green-400">
                        实际 ¥{task.actual_cost.toLocaleString()}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 矩阵模式：快速完成按钮（悬停显示）*/}
        {variant === 'matrix' && onQuickComplete && task.status !== 'done' && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleTaskComplete();
            }}
            className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
            title="快速完成"
            aria-label="快速完成任务"
          >
            <div className="w-6 h-6 rounded bg-green-600 hover:bg-green-500 flex items-center justify-center transition-colors">
              <span className="text-white text-xs">✓</span>
            </div>
          </button>
        )}
      </div>

      {/* 任务详情对话框 */}
      <TaskDetailDialog
        open={isDetailOpen}
        onOpenChange={setIsDetailOpen}
        taskId={task.id}
        onUpdate={handleTaskUpdate}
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
    prevProps.task.description === nextProps.task.description &&
    prevProps.task.owner === nextProps.task.owner &&
    prevProps.task.project.name === nextProps.task.project.name &&
    prevProps.task.project.groupName === nextProps.task.project.groupName &&
    prevProps.task.project.color === nextProps.task.project.color &&
    prevProps.task.subtask_count === nextProps.task.subtask_count &&
    prevProps.task.completed_subtasks === nextProps.task.completed_subtasks &&
    prevProps.task.estimated_cost === nextProps.task.estimated_cost &&
    prevProps.task.actual_cost === nextProps.task.actual_cost &&
    prevProps.variant === nextProps.variant &&
    prevProps.isDragging === nextProps.isDragging
  );
});
