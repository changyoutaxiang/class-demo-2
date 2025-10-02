"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle2,
  Calendar,
  Timer,
  Check,
  Edit2,
  MoreHorizontal,
  Clock,
  Play,
  Pause,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  TaskCardProps,
  PRIORITY_COLORS,
  STATUS_COLORS,
  STATUS_LABELS,
  TaskStatus
} from "@/types/dashboard";

// ✅ 使用 React.memo 并提供自定义比较函数，优化渲染性能
export const TaskCard = React.memo(function TaskCard({
  task,
  onTaskClick,
  onTaskUpdate,
  onTaskEdit
}: TaskCardProps) {
  // 任务点击事件（点击主体区域）
  const handleClick = () => {
    onTaskClick(task.id);
  };

  // 快速编辑任务
  const handleQuickEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    onTaskEdit(task.id);
  };

  // 快速完成任务
  const handleQuickComplete = async (e: React.MouseEvent) => {
    e.stopPropagation();

    if (task.status === 'done') {
      toast.info('任务已完成');
      return;
    }

    try {
      const response = await fetch(`/api/tasks/${task.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'done' })
      });

      if (!response.ok) throw new Error('更新失败');

      toast.success(`任务"${task.name}"已完成！`);
      onTaskUpdate();
    } catch (error) {
      console.error('完成任务失败:', error);
      toast.error('完成任务失败，请重试');
    }
  };

  // 快速状态切换
  const handleStatusChange = async (newStatus: TaskStatus, e: React.MouseEvent) => {
    e.stopPropagation();

    if (task.status === newStatus) return;

    try {
      const response = await fetch(`/api/tasks/${task.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });

      if (!response.ok) throw new Error('更新失败');

      toast.success(`任务状态已更新为"${STATUS_LABELS[newStatus]}"`);
      onTaskUpdate();
    } catch (error) {
      console.error('更新任务状态失败:', error);
      toast.error('更新失败，请重试');
    }
  };

  // 根据当前状态显示快速操作按钮
  const getQuickActions = () => {
    if (task.status === 'done') {
      return (
        <Button
          size="sm"
          variant="ghost"
          className="h-6 w-6 p-0 text-green-400 hover:bg-green-400/20"
          onClick={handleQuickComplete}
        >
          <CheckCircle2 className="h-3 w-3" />
        </Button>
      );
    }

    return (
      <div className="flex items-center gap-1">
        {/* 快速编辑按钮 */}
        <Button
          size="sm"
          variant="ghost"
          className="h-6 w-6 p-0 text-blue-400 hover:bg-blue-400/20"
          onClick={handleQuickEdit}
          title="编辑任务"
        >
          <Edit2 className="h-3 w-3" />
        </Button>

        {/* 快速完成按钮 */}
        <Button
          size="sm"
          variant="ghost"
          className="h-6 w-6 p-0 text-green-400 hover:bg-green-400/20"
          onClick={handleQuickComplete}
          title="完成任务"
        >
          <Check className="h-3 w-3" />
        </Button>

        {/* 状态切换下拉菜单 */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              size="sm"
              variant="ghost"
              className="h-6 w-6 p-0 text-gray-400 hover:bg-gray-400/20"
              title="更改状态"
            >
              <MoreHorizontal className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-32">
            {task.status !== 'todo' && (
              <DropdownMenuItem
                onClick={(e) => handleStatusChange('todo', e)}
                className="text-blue-400"
              >
                <Clock className="h-3 w-3 mr-2" />
                待办
              </DropdownMenuItem>
            )}
            {task.status !== 'in_progress' && (
              <DropdownMenuItem
                onClick={(e) => handleStatusChange('in_progress', e)}
                className="text-yellow-400"
              >
                <Play className="h-3 w-3 mr-2" />
                进行中
              </DropdownMenuItem>
            )}
            {task.status !== 'blocked' && (
              <DropdownMenuItem
                onClick={(e) => handleStatusChange('blocked', e)}
                className="text-red-400"
              >
                <Pause className="h-3 w-3 mr-2" />
                阻塞中
              </DropdownMenuItem>
            )}
            {task.status !== 'done' && (
              <DropdownMenuItem
                onClick={(e) => handleStatusChange('done', e)}
                className="text-green-400"
              >
                <CheckCircle2 className="h-3 w-3 mr-2" />
                已完成
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  };

  return (
    <div
      className="bg-[#0f172a] rounded-lg p-3 hover:bg-[#475569]/20 transition-colors cursor-pointer group"
      onClick={handleClick}
    >
      <div className="flex items-start gap-3">
        <div className={cn(
          "w-1.5 h-1.5 rounded-full mt-1.5",
          PRIORITY_COLORS[task.priority]
        )} />
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-1">
            <p className="text-white text-sm font-medium truncate flex-1">{task.name}</p>
            {/* 快速操作按钮 - 悬停时显示 */}
            <div className="opacity-0 group-hover:opacity-100 transition-opacity">
              {getQuickActions()}
            </div>
          </div>

          <div className="flex items-center gap-2 mb-2">
            <p className="text-xs text-gray-400">
              {task.project?.name} • {task.project?.project_group?.name}
            </p>
            <Badge
              variant="secondary"
              className={cn(
                "text-xs h-4 px-1",
                STATUS_COLORS[task.status]
              )}
            >
              {STATUS_LABELS[task.status]}
            </Badge>
          </div>

          <div className="flex items-center gap-3">
            {task.due_date && (
              <span className="text-xs text-gray-400 flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {format(parseISO(task.due_date), "MM-dd")}
              </span>
            )}
            {task.estimated_hours && task.estimated_hours > 0 && (
              <span className="text-xs text-gray-400 flex items-center gap-1">
                <Timer className="h-3 w-3" />
                {task.estimated_hours}h
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}, (prevProps, nextProps) => {
  // ✅ 自定义比较函数：只在关键属性变化时才重新渲染
  // 返回 true 表示 props 相等，不需要重新渲染
  // 返回 false 表示 props 不同，需要重新渲染
  return (
    prevProps.task.id === nextProps.task.id &&
    prevProps.task.name === nextProps.task.name &&
    prevProps.task.status === nextProps.task.status &&
    prevProps.task.priority === nextProps.task.priority &&
    prevProps.task.due_date === nextProps.task.due_date &&
    prevProps.task.estimated_hours === nextProps.task.estimated_hours &&
    prevProps.task.project?.name === nextProps.task.project?.name &&
    prevProps.task.project?.project_group?.name === nextProps.task.project?.project_group?.name
    // 注意：回调函数通过 useCallback 稳定引用，所以不需要比较
  );
});