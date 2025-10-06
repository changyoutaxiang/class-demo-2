// 项目状态
export type ProjectStatus = 'planning' | 'in_progress' | 'completed' | 'archived'

// 任务状态
export type TaskStatus = 'planning' | 'todo' | 'in_progress' | 'done' | 'blocked' | 'pending'

// 任务类型
export type TaskType = 'task' | 'milestone'

// 优先级
export type Priority = 'low' | 'medium' | 'high' | 'urgent'

// 项目优先级别名(与Priority相同,用于向后兼容)
export type ProjectPriority = Priority

// 依赖类型
export type DependencyType = 'finish_to_start' | 'start_to_start' | 'finish_to_finish' | 'start_to_finish'

// 项目组
export interface ProjectGroup {
  id: string
  name: string
  description?: string
  display_order: number
  created_at: string
  updated_at: string
}

// 项目
export interface Project {
  id: string
  project_group_id: string
  name: string
  description?: string
  goals?: string
  owner?: string
  status: ProjectStatus
  priority: Priority
  start_date?: string
  estimated_end_date?: string
  actual_end_date?: string
  progress_percentage: number
  doc_url?: string
  is_featured?: boolean          // 是否为重点项目（最多6个）
  created_at: string
  updated_at: string
  // 预算信息（从project_budgets表关联）
  budget?: ProjectBudget
  total_budget?: number
  actual_cost?: number
  // 预算汇总信息
  allocated_budget?: number      // 已分配预算（任务预算总和）
  unallocated_budget?: number    // 未分配预算
  tasks_estimated_cost?: number  // 任务预估成本总和
  tasks_actual_cost?: number     // 任务实际成本总和
  budget_utilization?: number    // 预算使用率（%）
  cost_performance?: number      // 成本绩效指数
}

// 任务
export interface Task {
  id: string
  project_id: string
  name: string
  description?: string
  status: TaskStatus
  type?: TaskType  // 任务类型：普通任务或里程碑
  priority: Priority
  owner?: string
  estimated_hours?: number
  actual_hours?: number
  start_date?: string
  due_date?: string
  position: number
  doc_url?: string
  created_at: string
  updated_at: string
  // 基线数据（用于进度对比）
  baseline_start?: string
  baseline_end?: string
  baseline_progress?: number
  // 预算和成本
  estimated_cost?: number
  actual_cost?: number
  cost_variance?: number  // 成本偏差（实际 - 预估）
}

// 子任务
export interface Subtask {
  id: string
  task_id: string
  name: string
  description?: string
  status: TaskStatus
  priority: Priority
  owner?: string
  estimated_hours?: number
  actual_hours?: number
  start_date?: string
  due_date?: string
  position: number
  created_at: string
  updated_at: string
}

// 子任务依赖
export interface SubtaskDependency {
  id: string
  predecessor_id: string
  successor_id: string
  dependency_type: DependencyType
  created_at: string
}

// 标签
export interface Tag {
  id: string
  name: string
  color: string
  created_at: string
}

// 时间记录
export interface TimeEntry {
  id: string
  task_id?: string
  subtask_id?: string
  start_time: string
  end_time?: string
  duration_minutes?: number
  description?: string
  created_at: string
}

// 附件
export interface Attachment {
  id: string
  project_id?: string
  task_id?: string
  subtask_id?: string
  filename: string
  file_path: string
  file_size?: number
  mime_type?: string
  uploaded_by?: string
  created_at: string
}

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
  type?: 'project' | 'task' | 'subtask'
}

// 项目预算
export interface ProjectBudget {
  id: string
  project_id: string
  total_budget: number
  currency: string
  planned_value?: any[]
  earned_value?: any[]
  actual_cost?: number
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