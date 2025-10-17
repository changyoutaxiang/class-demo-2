/**
 * 统计视图相关类型定义
 */

export interface StatsOverview {
  total_projects: number
  active_projects: number
  completed_projects: number
  planning_projects: number
  archived_projects: number
  avg_progress: number
  overdue_projects: number
  high_risk_projects: number
  total_tasks: number
  completed_tasks: number
  blocked_tasks: number
  task_completion_rate: number
  total_estimated_hours: number
  total_actual_hours: number
}

export interface ResourceWorkload {
  owner: string
  project_count: number
  total_tasks: number
  active_tasks: number
  blocked_tasks: number
  todo_tasks: number
  estimated_hours: number
  actual_hours: number
  utilization_rate: number
  workload_level: 'low' | 'medium' | 'high' | 'overload'
}

export interface RiskProject {
  id: string
  name: string
  project_group_id: string
  project_group_name: string
  status: string
  priority: string
  progress: number
  estimated_end_date: string
  blocked_tasks: number
  overdue_tasks: number
  completion_rate: number
  risk_score: number
  risk_level: 'low' | 'medium' | 'high' | 'critical'
}

export interface ProjectDetail {
  id: string
  name: string
  description: string | null
  status: 'planning' | 'in_progress' | 'completed' | 'archived'
  priority: 'low' | 'medium' | 'high' | 'urgent'
  progress_percentage: number
  start_date: string | null
  estimated_end_date: string | null
  actual_end_date: string | null
  created_at: string
  updated_at: string
  project_group_id: string
  project_groups: {
    id: string
    name: string
  } | null
  task_stats: {
    total_tasks: number
    completed_tasks: number
    blocked_tasks: number
    completion_rate: number
    overdue_tasks: number
  }
  risk_info: {
    risk_score: number
    risk_level: 'low' | 'medium' | 'high' | 'critical'
  }
}

export interface ProjectGroup {
  id: string
  name: string
  description: string | null
  display_order: number
}

/**
 * 项目组聚合统计数据
 * 从项目、任务、风险数据中聚合计算得出
 */
export interface ProjectGroupStats {
  /** 项目组ID */
  group_id: string
  /** 项目组名称 */
  group_name: string
  /** 项目组描述 */
  group_description: string | null

  /** 项目统计 */
  project_count: number
  active_projects: number
  completed_projects: number
  planning_projects: number
  archived_projects: number

  /** 进度统计 */
  avg_progress: number

  /** 任务统计 */
  total_tasks: number
  completed_tasks: number
  blocked_tasks: number
  task_completion_rate: number
  overdue_tasks: number

  /** 风险统计 */
  high_risk_count: number
  critical_risk_count: number
  avg_risk_score: number
  risk_distribution: {
    low: number
    medium: number
    high: number
    critical: number
  }

  /** 工时统计 */
  total_estimated_hours: number
  total_actual_hours: number
  hours_variance: number // 实际-预估
  hours_variance_rate: number // (实际-预估)/预估

  /** 健康度指标 (0-100) */
  health_score: number

  /** 健康度评分细节 (便于调试和展示) */
  health_score_breakdown?: {
    progressScore: number
    taskCompletionScore: number
    riskScore: number
    overdueScore: number
    hoursScore: number
  }

  /** 项目详情列表 */
  projects: ProjectDetail[]
}

/**
 * 项目组对比数据 (用于图表展示)
 */
export interface ProjectGroupComparison {
  group_id: string
  group_name: string
  project_count: number
  avg_progress: number
  high_risk_count: number
  task_completion_rate: number
  hours_variance_rate: number
}
