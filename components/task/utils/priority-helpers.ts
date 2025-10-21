/**
 * 优先级相关工具函数
 */

import type { Priority } from '../types';

/**
 * 获取优先级显示名称
 */
export function getPriorityName(priority: Priority): string {
  const names: Record<Priority, string> = {
    urgent: '紧急',
    high: '高',
    medium: '中',
    low: '低',
  };
  return names[priority] || '未知';
}

/**
 * 获取优先级颜色类名(Tailwind CSS)
 */
export function getPriorityColor(priority: Priority): string {
  const colors: Record<Priority, string> = {
    urgent: 'bg-red-500 text-white',
    high: 'bg-orange-500 text-white',
    medium: 'bg-yellow-500 text-black',
    low: 'bg-green-500 text-white',
  };
  return colors[priority] || 'bg-gray-500 text-white';
}

/**
 * 获取优先级数值(用于排序)
 */
export function getPriorityValue(priority: Priority): number {
  const values: Record<Priority, number> = {
    urgent: 4,
    high: 3,
    medium: 2,
    low: 1,
  };
  return values[priority] || 0;
}

/**
 * 比较两个优先级
 * @returns 正数表示 a > b, 负数表示 a < b, 0表示相等
 */
export function comparePriority(a: Priority, b: Priority): number {
  return getPriorityValue(a) - getPriorityValue(b);
}

/**
 * 优先级选项(用于下拉菜单)
 */
export const PRIORITY_OPTIONS: Array<{ value: Priority; label: string; color: string }> = [
  { value: 'urgent', label: '紧急', color: 'bg-red-500' },
  { value: 'high', label: '高', color: 'bg-orange-500' },
  { value: 'medium', label: '中', color: 'bg-yellow-500' },
  { value: 'low', label: '低', color: 'bg-green-500' },
];
