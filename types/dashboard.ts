/**
 * Dashboard 相关类型定义
 * 用于提高类型安全性和代码可维护性
 */

// 任务状态类型
export type TaskStatus = 'planning' | 'todo' | 'in_progress' | 'done' | 'blocked' | 'pending';

// 任务优先级类型
export type TaskPriority = 'urgent' | 'high' | 'medium' | 'low';

// 项目组信息
export interface ProjectGroup {
  id: string;
  name: string;
}

// 项目信息
export interface Project {
  id: string;
  name: string;
  project_group?: ProjectGroup;
}

// Dashboard 任务卡片类型
export interface DashboardTask {
  id: string;
  name: string;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  estimated_hours: number;
  project?: Project;
  // 可选的分类标签（用于本周任务分组）
  category?: 'today' | 'tomorrow' | 'this_week';
  // 可选的超期天数（用于超期任务）
  daysOverdue?: number;
}

// TaskCard 组件的 Props 类型
export interface TaskCardProps {
  task: DashboardTask;
  onTaskClick: (taskId: string) => void;
  onTaskUpdate: () => void;
  onTaskEdit: (taskId: string) => void;
}

// 状态颜色映射类型
export const STATUS_COLORS: Record<TaskStatus, string> = {
  planning: "text-gray-400",
  todo: "text-blue-400",
  in_progress: "text-yellow-400",
  done: "text-green-400",
  blocked: "text-red-400",
  pending: "text-orange-400"
};

// 状态标签映射类型
export const STATUS_LABELS: Record<TaskStatus, string> = {
  planning: "规划中",
  todo: "待办",
  in_progress: "进行中",
  done: "已完成",
  blocked: "阻塞中",
  pending: "搁置中"
};

// 优先级颜色映射类型
export const PRIORITY_COLORS: Record<TaskPriority, string> = {
  urgent: "bg-red-500",
  high: "bg-orange-500",
  medium: "bg-yellow-500",
  low: "bg-green-500"
};