import { Tables } from '@/lib/supabase/database.types'
import type { ProjectMember } from './user'

// ============================================
// 基础类型别名
// ============================================

// 项目状态
export type ProjectStatus = 'planning' | 'in_progress' | 'completed' | 'archived'

// 任务状态
export type TaskStatus = 'todo' | 'in_progress' | 'done'

// 任务类型
export type TaskType = 'task' | 'milestone'

// 优先级
export type Priority = 'low' | 'medium' | 'high' | 'urgent'

// 项目优先级别名(与Priority相同,用于向后兼容)
export type ProjectPriority = Priority

// 依赖类型
export type DependencyType = 'finish_to_start' | 'start_to_start' | 'finish_to_finish' | 'start_to_finish'

// 文档类型（与数据库 notebooks.document_type 枚举对应）
export type DocumentType = 'background' | 'process' | 'decision' | 'value'

// 项目文档项（用于项目仪表板文档区域显示）
export interface DocumentItem {
  id: string
  title: string
  document_type: DocumentType
  url: string
}

// ============================================
// 数据库类型重导出（统一使用 Supabase 生成的类型）
// ============================================

// ✅ 任务类型：直接使用数据库类型，扩展额外字段
export type Task = Tables<'tasks'> & {
  // 基线数据（用于进度对比）
  baseline_start?: string
  baseline_end?: string
  baseline_progress?: number
  // 成本偏差（实际 - 预估）
  cost_variance?: number
  // 任务类型标识
  type?: TaskType
  // 任务负责人（单一负责人）
  assigned_to?: string | null
}

// ✅ 任务（带UI字段映射）- 用于组件显示
// 将数据库的 name/owner 映射为 UI 的 title/assignee，并添加计算字段
export interface TaskWithFields extends Omit<Task, 'name' | 'owner'> {
  title: string                    // 映射自 name
  assignee: string                 // 映射自 owner
  progress: number                 // 计算字段：任务完成进度
}

// ✅ 看板任务类型 - 用于KanbanBoard等组件
export interface KanbanTask {
  id: string
  name: string
  title?: string
  priority: Priority | string | null  // 兼容数据库中的 string | null
  assigned_to: string | null
  assignee?: string | null
  due_date: string | null
  description: string | null
  project?: any // 或定义具体类型
  subtask_count?: number | null  // 兼容数据库中的 number | null
  completed_subtasks?: number | null  // 兼容数据库中的 number | null
  estimated_cost?: number | null
  actual_cost?: number | null
  [key: string]: any              // 允许额外的扩展属性
}

// ✅ 项目组：直接使用数据库类型
export type ProjectGroup = Tables<'project_groups'>

// ============================================
// 项目扩展字段（OKR / 风险）
// ============================================

export type ProjectKeyResultStatus = 'not_started' | 'on_track' | 'at_risk' | 'off_track' | 'completed'

export interface ProjectKeyResult {
  id?: string | null
  title: string
  description?: string | null
  metric?: string | null
  unit?: string | null
  current?: number | null
  target?: number | null
  progress?: number | null
  status?: ProjectKeyResultStatus | null
  isAchieved?: boolean // 是否已达成（用于庆祝效果）
}

export type ProjectRiskSeverity = 'low' | 'medium' | 'high' | 'critical'
export type ProjectRiskStatus = 'open' | 'monitoring' | 'mitigating' | 'resolved' | 'closed'

export interface ProjectRiskEntry {
  id?: string | null
  title: string
  description?: string | null
  category?: string | null
  owner?: string | null
  status?: ProjectRiskStatus | null
  impact?: ProjectRiskSeverity | null
  likelihood?: ProjectRiskSeverity | null
  mitigation?: string | null
  contingency?: string | null
  dueDate?: string | null
}

// ✅ 项目：直接使用数据库类型，扩展额外字段
export type Project = Omit<Tables<'projects'>, 'okr_key_results' | 'risk_register'> & {
  // 预算信息（从project_budgets表关联）
  budget_detail?: ProjectBudget
  // 预算汇总信息
  allocated_budget?: number      // 已分配预算（任务预算总和）
  unallocated_budget?: number    // 未分配预算
  tasks_estimated_cost?: number  // 任务预估成本总和
  tasks_actual_cost?: number     // 任务实际成本总和
  budget_utilization?: number    // 预算使用率（%）
  cost_performance?: number      // 成本绩效指数
  total_budget?: number | null   // 服务层计算的预算总额
  actual_cost?: number | null    // 服务层计算的实际成本
  task_count?: number
  active_task_count?: number
  completed_tasks?: number
  progress?: number              // 任务完成进度 (0-100)
  timeProgress?: number          // 时间进度 (0-100)，基于开始/结束时间计算
  // 项目组名称（从 project_groups 表关联，用于工作台页面显示）
  group_name?: string | null
  // 任务关联（可选，用于级联查询）
  tasks?: Task[]
  // 项目成员（可选，用于级联查询）
  members?: ProjectMember[]
  // OKR 与风险
  okr_key_results?: ProjectKeyResult[]
  risk_register?: ProjectRiskEntry[]
  // 负责人展示信息（服务端解析 owner 字段后提供）
  owner_profile?: {
    id?: string | null
    name: string
    avatar?: string | null
  } | null
  // 项目文档（用于卡片文档区域显示）
  project_documents?: DocumentItem[]
}

// ✅ 项目（带嵌套关联数据）- 用于 API 响应
// 当 API 使用 .select() 查询嵌套关系时返回此类型
export interface ProjectWithRelations extends Omit<Project, 'tasks'> {
  // 关键任务（单值，向后兼容）
  key_task?: string | null
  // 关键任务列表（最多2个任务的UUID）
  key_tasks?: string[]
  // 预算信息（嵌套查询）
  project_budgets?: Array<{
    id: string
    total_budget: number | null
    actual_cost: number | null
    currency: string
  }>
  // 任务列表（嵌套查询，仅部分字段）
  tasks?: Array<{
    id: string
    name: string              // 任务名称（数据库字段名）
    title?: string            // 兼容旧代码（已废弃）
    status: TaskStatus
    priority: Priority
    estimated_cost: number | null
    assigned_to: string | null  // 任务负责人（UUID，指向 users 表）
  }>
  // 笔记本/文档（嵌套查询）
  notebooks?: Array<{
    id: string
    title: string
    document_type: DocumentType | null
  }>
  // 项目成员（嵌套查询）
  project_members?: Array<{
    user_id: string
    role: string
    users?: {
      id: string
      name: string | null
      email: string
      avatar: string | null
    } | null
  }>
  // 服务端计算的预算字段
  allocated_budget?: number      // 已分配预算（任务预估成本总和）
  budget_utilization?: number    // 预算使用率（%）
}

// ✅ 标签：直接使用数据库类型
export type Tag = Tables<'tags'>

// ✅ 时间记录：直接使用数据库类型
export type TimeEntry = Tables<'time_entries'>

// ✅ 附件：直接使用数据库类型
export type Attachment = Tables<'attachments'>

// ============================================
// 以下接口保持不变（用于向后兼容或扩展字段）
// ============================================

// 看板列配置
export interface KanbanColumn {
  id: TaskStatus
  title: string
  color: string
  tasks: Task[]
}

// 甘特图任务项
export interface GanttTask {
  id: string
  name: string
  start: Date
  end: Date
  progress?: number
  dependencies?: string[]
  project?: string
  type?: 'project' | 'task'
  color?: string
}

// 项目预算
export interface ProjectBudget {
  id: string
  project_id: string
  total_budget: number
  currency: string
  planned_value?: unknown[]
  earned_value?: unknown[]
  actual_cost: number | null  // 与数据库保持一致
  baseline_budget?: number
  contingency_reserve?: number
  management_reserve?: number
  created_at: string
  updated_at: string
}

// 项目风险
export interface ProjectRisk {
  id: string
  project_id: string
  risk_id: string
  risk_name: string
  description?: string
  category: 'technical' | 'schedule' | 'cost' | 'resource' | 'external' | 'quality'
  probability: number
  impact: number
  risk_score: number
  status: 'identified' | 'assessed' | 'mitigated' | 'closed' | 'occurred'
  response_strategy?: 'avoid' | 'mitigate' | 'transfer' | 'accept'
  mitigation_plan?: string
  contingency_plan?: string
  owner?: string
  due_date?: string
  created_at: string
  updated_at: string
}

// 导出用户和成员相关类型
export * from './user'
