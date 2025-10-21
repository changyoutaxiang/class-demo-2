/**
 * Task 相关工具函数
 */

import type { Task, TaskCardData, TaskStatus, Priority, SubtaskStats } from '../types';
import type { Subtask } from '../types';

/**
 * 获取任务状态显示名称
 */
export function getStatusName(status: TaskStatus): string {
  const names: Record<TaskStatus, string> = {
    planning: '规划中',
    todo: '待办',
    in_progress: '进行中',
    done: '已完成',
    blocked: '阻塞',
    pending: '暂停',
    cancelled: '已取消',
  };
  return names[status] || '未知';
}

/**
 * 获取任务状态颜色类名
 */
export function getStatusColor(status: TaskStatus): string {
  const colors: Record<TaskStatus, string> = {
    planning: 'bg-blue-500 text-white',
    todo: 'bg-gray-500 text-white',
    in_progress: 'bg-yellow-500 text-black',
    done: 'bg-green-500 text-white',
    blocked: 'bg-red-500 text-white',
    pending: 'bg-orange-500 text-white',
    cancelled: 'bg-gray-400 text-white',
  };
  return colors[status] || 'bg-gray-500 text-white';
}

/**
 * 任务状态选项(用于下拉菜单)
 */
export const TASK_STATUS_OPTIONS: Array<{ value: TaskStatus; label: string; color: string }> = [
  { value: 'planning', label: '规划中', color: 'bg-blue-500' },
  { value: 'todo', label: '待办', color: 'bg-gray-500' },
  { value: 'in_progress', label: '进行中', color: 'bg-yellow-500' },
  { value: 'blocked', label: '阻塞', color: 'bg-red-500' },
  { value: 'pending', label: '暂停', color: 'bg-orange-500' },
  { value: 'done', label: '已完成', color: 'bg-green-500' },
  { value: 'cancelled', label: '已取消', color: 'bg-gray-400' },
];

/**
 * 检查任务是否逾期
 */
export function isTaskOverdue(task: Task): boolean {
  if (!task.due_date) return false;
  if (task.status === 'done' || task.status === 'cancelled') return false;

  const dueDate = new Date(task.due_date);
  const now = new Date();
  return dueDate < now;
}

/**
 * 计算任务剩余天数
 * @returns 正数表示剩余天数,负数表示逾期天数,null表示没有截止日期
 */
export function getTaskRemainingDays(task: Task): number | null {
  if (!task.due_date) return null;

  const dueDate = new Date(task.due_date);
  const now = new Date();
  const diffTime = dueDate.getTime() - now.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  return diffDays;
}

/**
 * 将 Task 转换为 TaskCardData
 *
 * @param task - 完整的任务对象(从数据库获取)
 * @param options - 可选的额外数据
 * @returns TaskCardData - 卡片所需的数据格式
 */
export function taskToCardData(
  task: Task,
  options?: {
    subtask_count?: number;
    completed_subtasks?: number;
    estimated_cost?: number;
    actual_cost?: number;
  }
): TaskCardData {
  return {
    id: task.id,
    name: task.name,
    status: (task.status as TaskStatus) || 'todo',
    priority: (task.priority as Priority) || 'medium',
    description: task.description,

    project: {
      id: task.project?.id || task.project_id || '',
      name: task.project?.name || '未知项目',
      color: task.project?.color,
      groupName: task.project?.project_groups?.name,
    },

    assignee: task.assignee
      ? {
          id: task.assignee.id,
          name: task.assignee.full_name || task.assignee.email,
          email: task.assignee.email,
          avatar: task.assignee.avatar_url,
        }
      : null,

    start_date: task.start_date,
    due_date: task.due_date,
    progress: task.progress,
    subtask_count: options?.subtask_count,
    completed_subtasks: options?.completed_subtasks,
    estimated_cost: options?.estimated_cost,
    actual_cost: options?.actual_cost,
    tags: undefined, // Task表没有tags字段
    created_at: task.created_at || undefined,
    updated_at: task.updated_at || undefined,
  };
}

/**
 * 计算子任务统计信息
 */
export function calculateSubtaskStats(subtasks: Subtask[]): SubtaskStats {
  const total = subtasks.length;
  const completed = subtasks.filter((s) => s.status === 'done').length;
  const in_progress = subtasks.filter((s) => s.status === 'in_progress').length;
  const todo = subtasks.filter((s) => s.status === 'todo').length;
  const completion_rate = total > 0 ? Math.round((completed / total) * 100) : 0;

  return {
    total,
    completed,
    in_progress,
    todo,
    completion_rate,
  };
}

/**
 * 格式化日期为相对时间
 */
export function formatRelativeDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '';

  const date = new Date(dateStr);
  const now = new Date();
  const diffTime = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return '今天';
  if (diffDays === 1) return '昨天';
  if (diffDays === -1) return '明天';
  if (diffDays > 0 && diffDays < 7) return `${diffDays}天前`;
  if (diffDays < 0 && diffDays > -7) return `${Math.abs(diffDays)}天后`;

  return date.toLocaleDateString('zh-CN');
}

/**
 * 格式化工时显示
 */
export function formatHours(hours: number | null | undefined): string {
  if (!hours) return '0小时';
  if (hours < 1) return `${Math.round(hours * 60)}分钟`;
  return `${hours}小时`;
}
