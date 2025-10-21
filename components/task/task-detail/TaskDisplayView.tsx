/**
 * TaskDisplayView - 任务信息只读展示组件
 *
 * 职责:
 * - 显示任务详细信息
 * - 支持快速更新负责人
 * - 显示日期和工时信息
 */

'use client';

import { memo } from 'react';
import { Label } from '@/components/ui/label';
import { Calendar, Clock, Target } from 'lucide-react';
import { SimpleAssigneeSelector } from '@/components/task/SimpleAssigneeSelector';
import type { Task, TaskEditFormData } from '../types';

interface TaskDisplayViewProps {
  task: Task;
  onQuickUpdate?: (updates: Partial<TaskEditFormData>) => void;
}

export const TaskDisplayView = memo(function TaskDisplayView({
  task,
  onQuickUpdate,
}: TaskDisplayViewProps) {
  if (!task) return null;

  return (
    <div className="space-y-4">
      {/* 负责人显示 - 支持快速修改 */}
      <div>
        <Label className="text-sm text-gray-300 mb-2 block">任务负责人</Label>
        <SimpleAssigneeSelector
          projectId={task.project_id || ''}
          assignedTo={task.owner || task.user_id || undefined}
          onChange={(userId) => {
            onQuickUpdate?.({ owner: userId || null, user_id: userId || '' });
          }}
        />
      </div>

      {/* 日期和工时信息 */}
      <div className="grid grid-cols-2 gap-4">
        <div className="flex items-center gap-2 text-sm">
          <Calendar className="h-4 w-4 text-gray-400" />
          <span className="text-gray-400">开始日期:</span>
          <span className="text-white">
            {task.start_date ? new Date(task.start_date).toLocaleDateString('zh-CN') : "未设置"}
          </span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <Calendar className="h-4 w-4 text-gray-400" />
          <span className="text-gray-400">截止日期:</span>
          <span className="text-white">
            {task.due_date ? new Date(task.due_date).toLocaleDateString('zh-CN') : "未设置"}
          </span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <Clock className="h-4 w-4 text-gray-400" />
          <span className="text-gray-400">预估工时:</span>
          <span className="text-white">{task.estimated_hours || 0} 小时</span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <Target className="h-4 w-4 text-gray-400" />
          <span className="text-gray-400">实际工时:</span>
          <span className="text-white">{task.actual_hours || 0} 小时</span>
        </div>
      </div>

      {/* 其他信息 */}
      {task.end_date && (
        <div className="flex items-center gap-2 text-sm">
          <Calendar className="h-4 w-4 text-gray-400" />
          <span className="text-gray-400">结束日期:</span>
          <span className="text-white">
            {new Date(task.end_date).toLocaleDateString('zh-CN')}
          </span>
        </div>
      )}
    </div>
  );
});
