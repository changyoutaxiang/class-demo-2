import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * 获取任务状态对应的颜色类名
 * @param status 任务状态
 * @returns Tailwind CSS 颜色类名
 */
export function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    planning: "bg-gray-500",
    todo: "bg-blue-500",
    in_progress: "bg-yellow-500",
    done: "bg-green-500",
    blocked: "bg-red-500",
    pending: "bg-orange-500",
  };
  return colors[status] || "bg-gray-500";
}

/**
 * 获取项目状态对应的颜色类名
 * @param status 项目状态
 * @returns Tailwind CSS 颜色类名
 */
export function getProjectStatusColor(status: string): string {
  const colors: Record<string, string> = {
    planning: "bg-gray-500",
    active: "bg-blue-500",
    completed: "bg-green-500",
    on_hold: "bg-yellow-500",
    cancelled: "bg-red-500",
  };
  return colors[status] || "bg-gray-500";
}

/**
 * 获取优先级对应的颜色类名
 * @param priority 优先级
 * @returns Tailwind CSS 颜色类名
 */
export function getPriorityColor(priority: string): string {
  const colors: Record<string, string> = {
    urgent: "bg-red-500",
    high: "bg-orange-500",
    medium: "bg-yellow-500",
    low: "bg-green-500",
  };
  return colors[priority] || "bg-gray-500";
}
