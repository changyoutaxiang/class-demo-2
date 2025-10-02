import { cn } from '@/lib/utils';

/**
 * 渐变保存按钮样式
 * 用于保存操作的醒目按钮,在深色背景下有良好的可见性
 */
export const gradientSaveButtonStyles = cn(
  // 基础渐变
  "bg-gradient-to-r from-blue-600 to-purple-600",
  "hover:from-blue-700 hover:to-purple-700",
  // 深色模式渐变
  "dark:from-blue-500 dark:to-purple-500",
  "dark:hover:from-blue-600 dark:hover:to-purple-600",
  // 文字和阴影
  "text-white shadow-lg hover:shadow-xl",
  // 过渡效果
  "transition-all duration-200",
  // 禁用状态
  "disabled:opacity-60 disabled:cursor-not-allowed disabled:shadow-none",
  "disabled:from-gray-500 disabled:to-gray-600",
  "dark:disabled:from-gray-600 dark:disabled:to-gray-700"
);
