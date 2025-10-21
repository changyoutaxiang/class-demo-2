/**
 * Subtask 相关类型定义
 *
 * 子任务类型系统
 */

import type { Tables } from '@/lib/supabase/database.types';

// ============ 基础类型 ============

// 子任务状态应该与主任务状态保持一致
export type SubtaskStatus = 'planning' | 'todo' | 'in_progress' | 'done' | 'blocked' | 'pending';

// ============ 数据库类型扩展 ============

/**
 * 完整的子任务类型(从数据库获取)
 */
export type Subtask = Tables<'subtasks'> & {
  // 关联数据
  task?: {
    id: string;
    name: string;
  } | null;
  assignee?: {
    id: string;
    email: string;
    full_name?: string | null;
    avatar_url?: string | null;
  } | null;

  // 扩展字段
  is_expanded?: boolean; // 客户端状态,是否展开
};

/**
 * 子任务编辑表单数据
 */
export interface SubtaskEditFormData {
  name: string;
  description?: string | null;
  status: string | null; // 数据库中是string类型,不是严格的SubtaskStatus
  /** @deprecated 使用 assigned_to 代替 */
  owner?: string | null;
  /** @deprecated 使用 assigned_to 代替 */
  user_id?: string | null;
  /** 子任务负责人 UUID，关联 auth.users.id */
  assigned_to?: string | null;
  due_date?: string | null;
  estimated_cost?: number | null; // 使用 estimated_cost 而不是 estimated_hours
  position?: number | null; // 使用 position 而不是 order_index
}

/**
 * 子任务创建表单数据
 */
export interface SubtaskCreateFormData extends SubtaskEditFormData {
  task_id: string;
}

// ============ 工具类型 ============

/**
 * 子任务列表项显示数据
 */
export interface SubtaskListItemData {
  id: string;
  name: string;
  status: SubtaskStatus;
  description?: string | null;
  owner?: string | null;
  user_id?: string | null;
  due_date?: string | null;
  estimated_cost?: number | null;
  is_expanded: boolean;
  position: number | null;
}

/**
 * 子任务统计信息
 */
export interface SubtaskStats {
  total: number;
  completed: number;
  in_progress: number;
  todo: number;
  completion_rate: number; // 0-100
}
