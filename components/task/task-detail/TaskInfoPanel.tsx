/**
 * TaskInfoPanel - 任务信息面板组件
 *
 * 职责:
 * - 根据编辑状态切换显示/编辑模式
 * - 协调TaskDisplayView和TaskFormView
 * - TaskDisplayView 只读展示，TaskFormView 可编辑
 */

'use client';

import { memo } from 'react';
import { TaskFormView } from './TaskFormView';
import { TaskDisplayView } from './TaskDisplayView';
import type { Task, TaskEditFormData } from '../types';

interface TaskInfoPanelProps {
  task: Task | null;
  isEditing: boolean;
  formData?: TaskEditFormData | null;
  onFormChange?: (field: keyof TaskEditFormData, value: unknown) => void;
}

export const TaskInfoPanel = memo(function TaskInfoPanel({
  task,
  isEditing,
  formData,
  onFormChange,
}: TaskInfoPanelProps) {
  if (!task) return null;

  return (
    <div className="py-4 border-b border-gray-700">
      {isEditing ? (
        <TaskFormView
          formData={formData}
          onChange={onFormChange}
          projectId={task.project_id || ''}
        />
      ) : (
        <TaskDisplayView
          task={task}
        />
      )}
    </div>
  );
});
