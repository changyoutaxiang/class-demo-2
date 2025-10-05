/**
 * 艾森豪威尔矩阵公共工具函数
 *
 * 提供任务卡片展示相关的工具函数,确保一致性和可复用性
 */

import { differenceInDays } from 'date-fns';
import type { TaskStatus, TaskPriority } from '@/types/workspace';
import { Circle, Loader2, AlertCircle, CheckCircle2, XCircle, PauseCircle } from 'lucide-react';

/**
 * 优先级颜色配置
 */
export const PRIORITY_COLORS = {
  urgent: 'bg-red-500',
  high: 'bg-orange-500',
  medium: 'bg-yellow-500',
  low: 'bg-green-500',
} as const;

/**
 * 优先级文本颜色配置
 */
export const PRIORITY_TEXT_COLORS = {
  urgent: 'text-red-500',
  high: 'text-orange-500',
  medium: 'text-yellow-500',
  low: 'text-green-500',
} as const;

/**
 * 状态配置接口
 */
export interface StatusConfig {
  icon: typeof Circle;
  color: string;
  label: string;
  bgColor: string;
}

/**
 * 获取任务状态配置
 *
 * @param status 任务状态
 * @returns 状态的图标、颜色和标签配置
 */
export function getStatusConfig(status: TaskStatus): StatusConfig {
  switch (status) {
    case 'todo':
      return {
        icon: Circle,
        color: 'text-gray-400',
        label: '待办',
        bgColor: 'bg-gray-500/20',
      };
    case 'in_progress':
      return {
        icon: Loader2,
        color: 'text-blue-400',
        label: '进行中',
        bgColor: 'bg-blue-500/20',
      };
    case 'blocked':
      return {
        icon: AlertCircle,
        color: 'text-red-400',
        label: '阻塞',
        bgColor: 'bg-red-500/20',
      };
    case 'done':
      return {
        icon: CheckCircle2,
        color: 'text-green-400',
        label: '已完成',
        bgColor: 'bg-green-500/20',
      };
    case 'cancelled':
      return {
        icon: XCircle,
        color: 'text-gray-500',
        label: '已取消',
        bgColor: 'bg-gray-500/20',
      };
    default:
      return {
        icon: Circle,
        color: 'text-gray-400',
        label: status,
        bgColor: 'bg-gray-500/20',
      };
  }
}

/**
 * 紧急程度标签接口
 */
export interface UrgencyLabel {
  text: string;
  color: string;
  level: 'overdue' | 'today' | 'tomorrow' | 'soon' | 'later';
}

/**
 * 获取紧急程度标签
 *
 * 根据距离截止日期的天数,返回相应的紧急程度标签和颜色
 *
 * @param dueDate 截止日期字符串
 * @returns 紧急程度标签配置
 */
export function getUrgencyLabel(dueDate: string): UrgencyLabel {
  const days = differenceInDays(new Date(dueDate), new Date());

  if (days < 0) {
    return {
      text: '已逾期',
      color: 'text-red-400',
      level: 'overdue',
    };
  }

  if (days === 0) {
    return {
      text: '今天',
      color: 'text-red-400',
      level: 'today',
    };
  }

  if (days === 1) {
    return {
      text: '明天',
      color: 'text-orange-400',
      level: 'tomorrow',
    };
  }

  if (days <= 2) {
    return {
      text: `${days}天后`,
      color: 'text-yellow-400',
      level: 'soon',
    };
  }

  return {
    text: `${days}天后`,
    color: 'text-gray-400',
    level: 'later',
  };
}

/**
 * 获取优先级颜色类名
 *
 * @param priority 任务优先级
 * @returns Tailwind CSS 类名
 */
export function getPriorityColor(priority: TaskPriority): string {
  return PRIORITY_COLORS[priority] || PRIORITY_COLORS.low;
}

/**
 * 获取优先级文本颜色类名
 *
 * @param priority 任务优先级
 * @returns Tailwind CSS 类名
 */
export function getPriorityTextColor(priority: TaskPriority): string {
  return PRIORITY_TEXT_COLORS[priority] || PRIORITY_TEXT_COLORS.low;
}

/**
 * 获取优先级标签文本
 *
 * @param priority 任务优先级
 * @returns 中文标签
 */
export function getPriorityLabel(priority: TaskPriority): string {
  const labels = {
    urgent: '紧急',
    high: '高',
    medium: '中',
    low: '低',
  };
  return labels[priority] || '未知';
}

/**
 * 判断任务是否可以快速完成
 *
 * @param status 任务状态
 * @returns 是否显示快速完成按钮
 */
export function canQuickComplete(status: TaskStatus): boolean {
  return status !== 'done' && status !== 'cancelled';
}

/**
 * 格式化工时显示
 *
 * @param hours 小时数
 * @returns 格式化后的字符串
 */
export function formatHours(hours: number | null | undefined): string {
  if (!hours || hours === 0) return '';
  return `${hours}h`;
}
