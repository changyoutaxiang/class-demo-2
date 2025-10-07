import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// ============================================
// 🎯 类型定义 - 确保组件接口签名一致性
// ============================================

/**
 * 状态颜色函数类型
 * 用于确保组件 helpers 接口与工具函数签名一致
 */
export type StatusColorFn = (status: string | null) => string;

/**
 * 优先级颜色函数类型
 */
export type PriorityColorFn = (priority: string | null) => string;

/**
 * 状态名称函数类型（React.ReactNode 用于图标）
 */
export type StatusDisplayFn = (status: string | null) => React.ReactNode | string;

// ============================================
// 🛠️ 工具函数实现
// ============================================

/**
 * 获取任务状态对应的颜色类名
 * @param status 任务状态（允许 null）
 * @returns Tailwind CSS 颜色类名
 */
export function getStatusColor(status: string | null): string {
  const colors: Record<string, string> = {
    planning: "bg-gray-500",
    todo: "bg-blue-500",
    in_progress: "bg-yellow-500",
    done: "bg-green-500",
    blocked: "bg-red-500",
    pending: "bg-orange-500",
  };
  // ✅ 处理 null 值，返回默认颜色
  return (status && colors[status]) || "bg-gray-500";
}

/**
 * 获取项目状态对应的颜色类名
 * @param status 项目状态（允许 null）
 * @returns Tailwind CSS 颜色类名
 */
export function getProjectStatusColor(status: string | null): string {
  const colors: Record<string, string> = {
    planning: "bg-gray-500",
    active: "bg-blue-500",
    completed: "bg-green-500",
    on_hold: "bg-yellow-500",
    cancelled: "bg-red-500",
  };
  // ✅ 处理 null 值，返回默认颜色
  return (status && colors[status]) || "bg-gray-500";
}

/**
 * 获取优先级对应的颜色类名
 * @param priority 优先级（允许 null）
 * @returns Tailwind CSS 颜色类名
 */
export function getPriorityColor(priority: string | null): string {
  const colors: Record<string, string> = {
    urgent: "bg-red-500",
    high: "bg-orange-500",
    medium: "bg-yellow-500",
    low: "bg-green-500",
  };
  // ✅ 处理 null 值，返回默认颜色
  return (priority && colors[priority]) || "bg-gray-500";
}
