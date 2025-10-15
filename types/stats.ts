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
