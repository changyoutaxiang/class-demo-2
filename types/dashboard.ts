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

// ============================================
// API Route 专用类型定义
// (用于 /api/dashboard 路由的类型安全)
// ============================================

/**
 * 项目状态
 */
export type ProjectStatus =
  | 'planning'    // 规划中
  | 'active'      // 进行中
  | 'completed'   // 已完成
  | 'on_hold'     // 暂停
  | 'cancelled';  // 已取消

/**
 * 项目健康状态
 */
export type HealthStatus =
  | 'good'      // 健康
  | 'warning'   // 警告
  | 'danger';   // 危险

/**
 * 项目组（完整信息）
 */
export interface FullProjectGroup {
  id: string;
  name: string;
  description: string | null;
  display_order: number;
}

/**
 * 项目（基础数据库字段）
 */
export interface BaseProject {
  id: string;
  name: string;
  status: ProjectStatus;
  progress_percentage: number;
  estimated_end_date: string | null;
  project_group_id: string;
}

/**
 * 任务（基础数据库字段）
 */
export interface BaseTask {
  id: string;
  name: string;
  project_id: string;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  estimated_hours: number | null;
}

/**
 * 本周任务（详细字段）
 */
export interface WeekTask {
  id: string;
  name: string;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  estimated_hours: number | null;
  project_id: string;
}

/**
 * 增强的项目（包含计算字段）
 */
export interface EnrichedProject extends BaseProject {
  totalTasks: number;          // 总任务数
  actualTasks: number;          // 实际任务数（排除planning和pending）
  completedTasks: number;       // 已完成任务数
  blockedTasks: number;         // 阻塞任务数
  healthStatus: HealthStatus;   // 健康状态
}

/**
 * 增强的项目组（包含项目列表）
 */
export interface EnrichedProjectGroup extends FullProjectGroup {
  projects: EnrichedProject[];
}

/**
 * 增强的本周任务（包含关联信息和分类）
 */
export interface EnrichedWeekTask extends WeekTask {
  category?: 'today' | 'tomorrow' | 'this_week';  // 任务分类：今日/明日/本周其他
  project: {
    id: string;
    name: string;
    project_group: {
      name: string;
    } | null;
  } | null;
}

/**
 * 超期任务
 */
export interface OverdueTask extends BaseTask {
  project?: {
    id: string;
    name: string;
    project_group?: {
      name: string;
    } | null;
  } | null;
}

/**
 * 最近新增项目
 */
export interface RecentProject extends BaseProject {
  created_at: string;
  created_by: string | null;
}

/**
 * 最近新增任务
 */
export interface RecentTask {
  id: string;
  name: string;
  status: TaskStatus;
  priority: TaskPriority;
  created_at: string;
  created_by: string | null;
  project_id: string;
}

/**
 * 最近新增项（联合类型）
 */
export type RecentAddition =
  | (RecentProject & {
      type: 'project';
      project_group: FullProjectGroup | undefined;
    })
  | (RecentTask & {
      type: 'task';
      project: {
        id: string;
        name: string;
        project_group: {
          name: string;
        } | null;
      } | null;
    });

/**
 * 重点项目（包含统计信息）
 */
export interface FeaturedProject {
  id: string;
  name: string;
  description?: string | null;
  status: ProjectStatus;
  priority: TaskPriority;
  progress_percentage: number;
  project_group_id: string;
  task_count: number;
  active_task_count: number;  // 活动任务数（排除规划中和搁置中的任务）
  completed_tasks: number;
  progress: number;
  group_name: string;
}

/**
 * Dashboard数据结构
 */
export interface DashboardData {
  projectGroups: EnrichedProjectGroup[];
  weekTasks: EnrichedWeekTask[];
  overdueTasks: OverdueTask[];
  recentAdditions: RecentAddition[];
  featuredProjects?: FeaturedProject[];  // 重点项目（最多6个）
}

/**
 * API响应元数据
 */
export interface DashboardMeta {
  timestamp: string;       // ISO时间戳
  queryTime: number;       // 查询耗时（毫秒）
  projectsCount: number;   // 项目总数
  tasksCount: number;      // 任务总数
}

/**
 * API成功响应
 */
export interface DashboardSuccessResponse {
  success: true;
  data: DashboardData;
  meta: DashboardMeta;
  warnings?: string[];     // 部分查询失败的警告信息
}

/**
 * API失败响应
 */
export interface DashboardErrorResponse {
  success: false;
  error: string;
  message: string;
}

/**
 * Dashboard API 完整响应类型
 */
export type DashboardResponse = DashboardSuccessResponse | DashboardErrorResponse;