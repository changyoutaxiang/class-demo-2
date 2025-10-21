/**
 * TaskHeader - 任务详情对话框头部组件
 *
 * 职责:
 * - 显示任务标题和徽章
 * - 编辑/保存/取消按钮
 * - 协作状态指示器
 * - 编辑警告提示
 */

'use client';

import { memo, useMemo } from 'react';
import { Edit, MoreVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { ActiveUsersIndicator } from '@/components/collaboration/active-users-indicator';
import { getPriorityColor, getPriorityName } from '../utils/priority-helpers';
import { getStatusName } from '../utils/task-helpers';
import type { Task, TaskEditFormData, Priority, TaskStatus } from '../types';

interface TaskHeaderProps {
  task: Task | null;
  isEditing: boolean;
  isOtherUserEditing?: boolean;
  taskForm?: TaskEditFormData | null;

  // 事件处理
  onEditToggle: () => void;
  onSave: () => void;
  onCancel: () => void;
  onTransferClick: () => void;
  onFormChange?: (field: keyof TaskEditFormData, value: unknown) => void;
}

export const TaskHeader = memo(function TaskHeader({
  task,
  isEditing,
  isOtherUserEditing = false,
  taskForm,
  onEditToggle,
  onSave,
  onCancel,
  onTransferClick,
  onFormChange,
}: TaskHeaderProps) {
  // 使用 useMemo 缓存动态样式计算 (必须在条件返回之前调用)
  const priorityBadge = useMemo(() => {
    if (!task) return { color: '', name: '' };
    return {
      color: getPriorityColor((task.priority || 'medium') as Priority),
      name: getPriorityName((task.priority || 'medium') as Priority),
    };
  }, [task, task?.priority]);

  const statusBadge = useMemo(() => {
    if (!task) return { name: '' };
    return {
      name: getStatusName((task.status || 'todo') as TaskStatus),
    };
  }, [task, task?.status]);

  const descriptionClassName = useMemo(
    () => isEditing ? "sr-only" : "text-gray-400",
    [isEditing]
  );

  if (!task) return null;

  return (
    <DialogHeader>
      <div className="flex items-center justify-between pr-12">
        <DialogTitle className="text-xl flex items-center gap-2 flex-1">
          {isEditing ? (
            <Input
              value={taskForm?.name || task.name}
              onChange={(e) => onFormChange?.('name', e.target.value)}
              className="bg-[#0f172a] border-[#475569] text-white"
              placeholder="任务名称"
            />
          ) : (
            <>
              {task.name}
              <Badge className={priorityBadge.color}>
                {priorityBadge.name}
              </Badge>
              <Badge variant="outline" className="border-gray-400 text-gray-300">
                {statusBadge.name}
              </Badge>
            </>
          )}
        </DialogTitle>

        <div className="flex items-center gap-3 flex-shrink-0">
          {/* 协作状态指示器 */}
          <ActiveUsersIndicator
            resourceId={task.id}
            size="md"
            showActivity={true}
            maxUsers={3}
          />

          {/* 编辑/保存按钮 */}
          {isEditing ? (
            <>
              <Button
                size="sm"
                onClick={onSave}
                className="bg-[#3b82f6] hover:bg-[#2563eb]"
              >
                保存
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={onCancel}
              >
                取消
              </Button>
            </>
          ) : (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={onEditToggle}
                className="border-gray-400 text-gray-300 hover:bg-[#475569]"
              >
                <Edit className="h-4 w-4 mr-1" />
                编辑
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-gray-400 text-gray-300 hover:bg-[#475569]"
                  >
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="bg-[#1e293b] border-[#475569]">
                  <DropdownMenuItem
                    onClick={onTransferClick}
                    className="text-white hover:bg-[#475569]"
                  >
                    转移任务
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )}
        </div>
      </div>

      {/* 编辑警告 */}
      {isOtherUserEditing && (
        <div className="mt-2 p-2 bg-yellow-500/10 border border-yellow-500/30 rounded text-yellow-300 text-sm">
          ⚠️ 其他用户正在编辑此任务
        </div>
      )}

      {/* 任务描述 */}
      <DialogDescription
        id="task-detail-description"
        className={descriptionClassName}
      >
        {isEditing ? "编辑任务详情" : (task.description || "暂无描述")}
      </DialogDescription>
    </DialogHeader>
  );
});
