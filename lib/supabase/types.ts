/**
 * 类型辅助工具
 * 简化 Supabase 数据库类型的引用
 *
 * @example
 * // 不使用辅助类型（冗长）
 * type Project = Database['public']['Tables']['projects']['Row']
 *
 * // 使用辅助类型（简洁）
 * type Project = Tables<'projects'>
 */

import { Database } from './database.types'

/**
 * 表的 Row 类型（查询返回的数据）
 * @example type Project = Tables<'projects'>
 */
export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row']

/**
 * 表的 Insert 类型（插入时的数据）
 * @example type ProjectInsert = TablesInsert<'projects'>
 */
export type TablesInsert<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Insert']

/**
 * 表的 Update 类型（更新时的数据）
 * @example type ProjectUpdate = TablesUpdate<'projects'>
 */
export type TablesUpdate<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Update']

/**
 * 表的关系类型
 * @example type ProjectRelations = TablesRelationships<'projects'>
 */
export type TablesRelationships<T extends keyof Database['public']['Tables']> =
  any // 简化类型定义

/**
 * 视图类型
 * @example type ProjectWithCreator = Views<'projects_with_creator'>
 */
export type Views<T extends keyof Database['public']['Views']> =
  Database['public']['Views'][T]['Row']

/**
 * 枚举类型
 * @example type Enums = Database['public']['Enums']
 */
export type Enums = Database['public']['Enums']

/**
 * JSON 类型（Supabase JSONB字段）
 * 表示可以存储在 JSONB 列中的所有有效值类型
 */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

// ==========================================
// 常用表类型快捷方式（减少重复引用）
// ==========================================

// 项目管理核心表
export type Project = Tables<'projects'>
export type ProjectInsert = TablesInsert<'projects'>
export type ProjectUpdate = TablesUpdate<'projects'>

export type Task = Tables<'tasks'>
export type TaskInsert = TablesInsert<'tasks'>
export type TaskUpdate = TablesUpdate<'tasks'>

export type Subtask = Tables<'subtasks'>
export type SubtaskInsert = TablesInsert<'subtasks'>
export type SubtaskUpdate = TablesUpdate<'subtasks'>

export type ProjectGroup = Tables<'project_groups'>
export type ProjectGroupInsert = TablesInsert<'project_groups'>
export type ProjectGroupUpdate = TablesUpdate<'project_groups'>

// AI系统表
export type AIConversation = Tables<'ai_conversations'>
export type AIConversationInsert = TablesInsert<'ai_conversations'>
export type AIConversationUpdate = TablesUpdate<'ai_conversations'>

export type AIMessage = Tables<'ai_messages'>
export type AIMessageInsert = TablesInsert<'ai_messages'>
export type AIMessageUpdate = TablesUpdate<'ai_messages'>

export type AIFeatureConfig = Tables<'ai_feature_configs'>
export type AIFeatureConfigInsert = TablesInsert<'ai_feature_configs'>
export type AIFeatureConfigUpdate = TablesUpdate<'ai_feature_configs'>

// 知识库系统表
export type Notebook = Tables<'notebooks'>
export type NotebookInsert = TablesInsert<'notebooks'>
export type NotebookUpdate = TablesUpdate<'notebooks'>

export type NotebookVersion = Tables<'notebook_versions'>
export type NotebookVersionInsert = TablesInsert<'notebook_versions'>
export type NotebookVersionUpdate = TablesUpdate<'notebook_versions'>

export type NotebookTemplate = Tables<'notebook_templates'>
export type NotebookTemplateInsert = TablesInsert<'notebook_templates'>
export type NotebookTemplateUpdate = TablesUpdate<'notebook_templates'>

// 资源管理表
export type Resource = Tables<'resources'>
export type ResourceInsert = TablesInsert<'resources'>
export type ResourceUpdate = TablesUpdate<'resources'>

export type ResourceAllocation = Tables<'resource_allocations'>
export type ResourceAllocationInsert = TablesInsert<'resource_allocations'>
export type ResourceAllocationUpdate = TablesUpdate<'resource_allocations'>

// 预算管理表
export type ProjectBudget = Tables<'project_budgets'>
export type ProjectBudgetInsert = TablesInsert<'project_budgets'>
export type ProjectBudgetUpdate = TablesUpdate<'project_budgets'>

// 用户相关表
export type User = Tables<'users'>
export type UserInsert = TablesInsert<'users'>
export type UserUpdate = TablesUpdate<'users'>

export type UserPreference = Tables<'user_preferences'>
export type UserPreferenceInsert = TablesInsert<'user_preferences'>
export type UserPreferenceUpdate = TablesUpdate<'user_preferences'>

// 标签系统
export type Tag = Tables<'tags'>
export type TagInsert = TablesInsert<'tags'>
export type TagUpdate = TablesUpdate<'tags'>

// 时间记录
export type TimeEntry = Tables<'time_entries'>
export type TimeEntryInsert = TablesInsert<'time_entries'>
export type TimeEntryUpdate = TablesUpdate<'time_entries'>

// 附件系统
export type Attachment = Tables<'attachments'>
export type AttachmentInsert = TablesInsert<'attachments'>
export type AttachmentUpdate = TablesUpdate<'attachments'>

// 问答系统
export type QAConversation = Tables<'qa_conversations'>
export type QAConversationInsert = TablesInsert<'qa_conversations'>
export type QAConversationUpdate = TablesUpdate<'qa_conversations'>

// 视图类型
// 注意：以下视图已在阶段三迁移中删除（依赖废弃的 owner 字段）
// export type ProjectWithCreator = Views<'projects_with_creator'> // ❌ 已删除
// export type TaskWithCreator = Views<'tasks_with_creator'> // ❌ 已删除
// export type NotebookWithCreator = Views<'notebooks_with_creator'> // ❌ 可能已删除
// export type SubtaskWithDependencies = Views<'subtask_with_dependencies'> // ❌ 视图不存在于数据库中

// ==========================================
// 通用类型（用于API响应）
// ==========================================

/**
 * 成功响应类型
 */
export interface ApiSuccess<T> {
  data: T
  error?: never
  message?: string
}

/**
 * 错误响应类型
 */
export interface ApiError {
  data?: never
  error: string
  message?: string
  code?: string
  details?: unknown
}

/**
 * API响应联合类型
 * @example
 * const response: ApiResponse<Project> = await fetch('/api/projects')
 * if (isApiError(response)) {
 *   console.error(response.error)
 * } else {
 *   console.log(response.data)
 * }
 */
export type ApiResponse<T> = ApiSuccess<T> | ApiError

/**
 * 检查是否为 API 错误响应
 */
export function isApiError<T>(response: ApiResponse<T>): response is ApiError {
  return 'error' in response && response.error !== undefined
}

/**
 * 检查是否为成功响应
 */
export function isApiSuccess<T>(response: ApiResponse<T>): response is ApiSuccess<T> {
  return 'data' in response && response.data !== undefined
}

/**
 * 分页响应类型
 */
export interface PaginatedResponse<T> {
  data: T[]
  count: number
  page: number
  pageSize: number
  totalPages: number
}

/**
 * Supabase查询错误类型
 */
export interface SupabaseError {
  message: string
  details?: string
  hint?: string
  code?: string
}
