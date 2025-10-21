/**
 * Task 相关类型定义
 *
 * 统一的任务类型系统,基于数据库 schema
 */

import type { Tables } from '@/lib/supabase/database.types';

// ============ 基础类型 ============

export type TaskStatus = 'planning' | 'todo' | 'in_progress' | 'done' | 'blocked' | 'pending' | 'cancelled';
export type Priority = 'urgent' | 'high' | 'medium' | 'low';

// ============ 数据库类型扩展 ============

/**
 * 完整的任务类型(从数据库获取)
 */
export type Task = Tables<'tasks'> & {
  // 关联数据
  project?: {
    id: string;
    name: string;
    color?: string | null;
    project_groups?: {
      name: string;
    } | null;
  } | null;
  assignee?: {
    id: string;
    email: string;
    full_name?: string | null;
    avatar_url?: string | null;
  } | null;

  // 扩展字段
  baseline_start?: string;
  baseline_end?: string;
  actual_start?: string;
  actual_end?: string;
  estimated_hours?: number;
  actual_hours?: number;
  progress?: number;
};

/**
 * 任务卡片显示数据(用于列表、看板等)
 */
export interface TaskCardData {
  id: string;
  name: string;
  status: TaskStatus;
  priority: Priority;
  description?: string | null;

  // 项目信息
  project: {
    id: string;
    name: string;
    color?: string | null;
    groupName?: string;
  };

  // 负责人信息
  assignee?: {
    id: string;
    name: string;
    email: string;
    avatar?: string | null;
  } | null;

  // 时间信息
  start_date?: string | null;
  due_date?: string | null;

  // 进度信息
  progress?: number;
  subtask_count?: number;
  completed_subtasks?: number;

  // 预算信息
  estimated_cost?: number | null;
  actual_cost?: number | null;

  // 其他元数据
  tags?: string[] | null;
  has_dependencies?: boolean;
  created_at?: string;
  updated_at?: string;
}

/**
 * 任务编辑表单数据
 */
export interface TaskEditFormData {
  name: string;
  description?: string | null;
  status: string | null; // 数据库中是string类型
  priority: string | null; // 数据库中是string类型
  /** @deprecated 使用 assigned_to 代替 */
  owner?: string | null;
  /** @deprecated 使用 assigned_to 代替 */
  user_id?: string;
  /** 任务负责人 UUID，关联 auth.users.id，必须是项目成员 */
  assigned_to?: string | null;
  start_date?: string | null;
  due_date?: string | null;
  estimated_hours?: number | null;
}

/**
 * 任务创建表单数据
 */
export interface TaskCreateFormData extends TaskEditFormData {
  project_id: string;
  parent_task_id?: string | null;
}

// ============ 工具类型 ============

/**
 * Task 转换为 TaskCardData 的结果
 */
export type TaskToCardDataResult = TaskCardData;

/**
 * 任务筛选条件
 */
export interface TaskFilterOptions {
  status?: TaskStatus[];
  priority?: Priority[];
  assignee_id?: string[];
  project_id?: string[];
  has_due_date?: boolean;
  overdue?: boolean;
  search?: string;
}

/**
 * 任务排序选项
 */
export type TaskSortField = 'priority' | 'due_date' | 'created_at' | 'updated_at' | 'name';
export type TaskSortOrder = 'asc' | 'desc';

export interface TaskSortOptions {
  field: TaskSortField;
  order: TaskSortOrder;
}
