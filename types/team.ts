/**
 * Team Page TypeScript Type Definitions
 *
 * @see docs/人员视角页面实施方案.md
 */

// ========== Member Types ==========

export type WorkloadLevel = 'light' | 'medium' | 'heavy'
export type UserStatus = 'active' | 'on_leave' | 'inactive'
export type UserRole = 'admin' | 'manager' | 'member' | 'viewer'

/**
 * Member workload statistics from the database view
 */
export interface MemberWorkloadStats {
  id: string
  name: string
  email: string
  avatar: string | null
  department: string | null
  position: string | null
  status: UserStatus

  // Project stats
  project_count: number
  active_project_count: number

  // Task stats
  total_tasks: number
  active_tasks: number
  completed_tasks: number
  blocked_tasks: number
  overdue_tasks: number

  // Time stats
  total_hours: number
  week_hours: number
  month_hours: number

  // Efficiency metrics
  completion_rate: number | null

  // Workload level
  workload_level: WorkloadLevel
}

/**
 * Extended member information (includes fields not in the view)
 */
export interface MemberInfo {
  id: string
  name: string
  email: string
  avatar: string | null
  department: string | null
  position: string | null
  status: UserStatus
  role: UserRole
  skills: string[]
  hourlyRate: number | null
  maxWeeklyHours: number
  joinedAt: string | null
}

/**
 * Member detail overview stats
 */
export interface MemberOverview {
  projectCount: number
  activeProjects: number
  totalTasks: number
  activeTasks: number
  completedTasks: number
  blockedTasks: number
  overdueTasks: number
  totalHours: number
  weekHours: number
  monthHours: number
  completionRate: number
  workloadLevel: WorkloadLevel
}

// ========== Team Stats Types ==========

/**
 * Workload distribution across team members
 */
export interface WorkloadDistribution {
  light: number
  medium: number
  heavy: number
}

/**
 * Department statistics
 */
export interface DepartmentStat {
  name: string
  count: number
}

/**
 * Top performer summary
 */
export interface TopPerformer {
  id: string
  name: string
  avatar: string | null
  completionRate: number
  completedTasks: number
  totalTasks: number
}

/**
 * Team-level statistics
 */
export interface TeamStats {
  totalMembers: number
  activeMembers: number
  onLeaveMembers: number
  totalProjects: number
  activeProjects: number
  totalTasks: number
  activeTasks: number
  completedTasks: number
  weeklyHours: number
  monthlyHours: number
  avgCompletionRate: number
  workloadDistribution: WorkloadDistribution
  departments: DepartmentStat[]
  topPerformers: TopPerformer[]
}

// ========== API Response Types ==========

/**
 * API response for /api/team/stats
 */
export interface TeamStatsResponse {
  data: TeamStats
}

/**
 * API response for /api/team/members
 */
export interface TeamMembersResponse {
  data: MemberWorkloadStats[]
  pagination: {
    total: number
    limit: number
    offset: number
    hasMore: boolean
  }
}

/**
 * API response for /api/team/[userId]/stats
 */
export interface MemberStatsResponse {
  data: {
    member: MemberInfo
    overview: MemberOverview
  }
}

// ========== Filter & Sort Types ==========

export type SortField = 'name' | 'workload' | 'completion_rate' | 'projects'
export type SortOrder = 'asc' | 'desc'

export interface MemberFilters {
  search: string
  department: string
  status: UserStatus | ''
  workload: WorkloadLevel | ''
}

export interface MemberSort {
  field: SortField
  order: SortOrder
}

// ========== View Types ==========

export type TeamView = 'overview' | 'member'
export type MemberTab = 'overview' | 'projects' | 'tasks' | 'worktime' | 'collaboration'

/**
 * Team page state
 */
export interface TeamPageState {
  view: TeamView
  selectedMemberId: string | null
  activeTab: MemberTab
  filters: MemberFilters
  sort: MemberSort
}
