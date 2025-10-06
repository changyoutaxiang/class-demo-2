// 用户类型定义

// 用户角色
export type UserRole = 'admin' | 'manager' | 'member' | 'viewer'

// 用户状态
export type UserStatus = 'active' | 'inactive' | 'on_leave'

// 技能级别
export type SkillLevel = 'beginner' | 'intermediate' | 'advanced' | 'expert'

// 用户技能
export interface UserSkill {
  name: string
  level: SkillLevel
  years_of_experience?: number
}

// 用户基本信息
export interface User {
  id: string
  name: string
  email: string
  avatar?: string
  role: UserRole
  status: UserStatus
  department?: string
  position?: string
  skills?: UserSkill[]
  hourly_rate?: number  // 小时费率（用于成本计算）
  max_weekly_hours?: number  // 每周最大工作小时数
  created_at: string
  updated_at: string
}

// 项目成员角色
export type MemberRole = 'owner' | 'admin' | 'member' | 'viewer'

// 项目成员
export interface ProjectMember {
  id: string
  project_id: string
  user_id: string
  role: MemberRole
  joined_at: string
  // 关联的用户信息（前端显示用）
  user?: User
  // 工作负载信息
  allocated_hours?: number  // 在该项目中分配的工时
  actual_hours?: number  // 实际工时
}

// 成员工作负载统计
export interface MemberWorkload {
  user_id: string
  user_name: string
  user_avatar?: string
  // 所有项目的工作负载
  total_allocated_hours: number  // 总分配工时
  total_actual_hours: number  // 总实际工时
  // 当前项目的工作负载
  project_allocated_hours?: number
  project_actual_hours?: number
  // 工作负载百分比（基于 max_weekly_hours）
  workload_percentage: number
  // 可用性状态
  availability: 'available' | 'busy' | 'overloaded'
  // 分配的任务数量
  task_count: number
  // 本周工作负载
  weekly_hours: number
}

// 成员选择器选项
export interface MemberSelectOption {
  value: string  // user_id
  label: string  // user_name
  user: User
  workload?: MemberWorkload
}
