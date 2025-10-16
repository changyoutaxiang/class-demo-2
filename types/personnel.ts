/**
 * 人员系统类型定义
 * 基于 Supabase 自动生成的类型,提供更友好的类型别名
 */

import { Database } from '@/lib/supabase/database.types'

// ============================================================================
// 用户相关类型
// ============================================================================

/** 用户表行类型 */
export type User = Database['public']['Tables']['users']['Row']

/** 用户插入类型 */
export type UserInsert = Database['public']['Tables']['users']['Insert']

/** 用户更新类型 */
export type UserUpdate = Database['public']['Tables']['users']['Update']

/** 用户角色 */
export type UserRole = 'admin' | 'manager' | 'member' | 'viewer'

/** 用户状态 */
export type UserStatus = 'active' | 'inactive' | 'on_leave'

/** 用户技能类型 */
export interface UserSkill {
  name: string
  level?: 'beginner' | 'intermediate' | 'advanced' | 'expert'
  years?: number
}

/** 扩展的用户信息(包含技能解析) */
export interface UserWithSkills extends Omit<User, 'skills'> {
  skills: UserSkill[]
}

// ============================================================================
// 项目成员相关类型
// ============================================================================

/** 项目成员表行类型 */
export type ProjectMember = Database['public']['Tables']['project_members']['Row']

/** 项目成员插入类型 */
export type ProjectMemberInsert = Database['public']['Tables']['project_members']['Insert']

/** 项目成员更新类型 */
export type ProjectMemberUpdate = Database['public']['Tables']['project_members']['Update']

/** 项目成员角色 */
export type ProjectMemberRole = 'owner' | 'admin' | 'member' | 'viewer'

/** 扩展的项目成员信息(包含用户详情) */
export interface ProjectMemberWithUser extends ProjectMember {
  user: User
}

// ============================================================================
// 工作负载相关类型
// ============================================================================

/** 成员工作负载统计 */
export interface MemberWorkload {
  userId: string
  userName: string
  totalAllocatedHours: number
  totalActualHours: number
  maxWeeklyHours: number
  utilizationRate: number // 利用率百分比
  projects: {
    projectId: string
    projectName: string
    allocatedHours: number
    actualHours: number
    role: ProjectMemberRole
  }[]
}

/** 项目成员分配情况 */
export interface ProjectAllocation {
  projectId: string
  projectName: string
  members: {
    userId: string
    userName: string
    role: ProjectMemberRole
    allocatedHours: number
    actualHours: number
    availability: number // 可用性百分比
  }[]
}

// ============================================================================
// 成员选择器相关类型
// ============================================================================

/** 成员选择选项 */
export interface MemberSelectOption {
  value: string // userId
  label: string // userName
  email: string
  avatar?: string
  role: UserRole
  department?: string
  position?: string
  skills: UserSkill[]
  availability: number
}

/** 成员筛选条件 */
export interface MemberFilter {
  roles?: UserRole[]
  statuses?: UserStatus[]
  departments?: string[]
  skills?: string[]
  minAvailability?: number
  searchQuery?: string
}

// ============================================================================
// API 响应类型
// ============================================================================

/** 成员 API 响应 */
export interface MembersResponse {
  data: User[] | null
  error: Error | null
  count?: number
}

/** 项目成员 API 响应 */
export interface ProjectMembersResponse {
  data: ProjectMemberWithUser[] | null
  error: Error | null
  count?: number
}

/** 工作负载 API 响应 */
export interface WorkloadResponse {
  data: MemberWorkload[] | null
  error: Error | null
}

// ============================================================================
// 成员活动日志类型(预留给阶段 E)
// ============================================================================

/** 成员活动类型 */
export type MemberActivityType =
  | 'joined'
  | 'left'
  | 'role_changed'
  | 'hours_updated'
  | 'profile_updated'

/** 成员活动日志 */
export interface MemberActivityLog {
  id: string
  projectId: string
  userId: string
  activityType: MemberActivityType
  metadata: Record<string, unknown>
  createdAt: string
}

// ============================================================================
// 任务责任人相关类型
// ============================================================================

/** 任务责任人角色 */
export type TaskAssigneeRole = 'assignee' | 'reviewer' | 'observer'

/** 任务责任人基础类型 */
export interface TaskAssignee {
  id: string
  task_id: string
  user_id: string
  role: TaskAssigneeRole
  assigned_at: string
  assigned_by?: string
  created_at: string
}

/** 任务责任人插入类型 */
export interface TaskAssigneeInsert {
  task_id: string
  user_id: string
  role?: TaskAssigneeRole
  assigned_by?: string
}

/** 任务责任人更新类型 */
export interface TaskAssigneeUpdate {
  role?: TaskAssigneeRole
}

/** 扩展的任务责任人信息(包含用户详情) */
export interface TaskAssigneeWithUser extends TaskAssignee {
  user: User
}
