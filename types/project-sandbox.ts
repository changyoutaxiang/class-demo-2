/**
 * 项目沙盘页面的类型定义
 * 用于统一数据结构,提供全景汇报中心的类型支持
 */

// ============ 基础类型 ============

/** 项目总览 */
export interface SandboxOverview {
  projectId: string
  projectName: string
  description: string | null
  status: string
  priority: string
  owner: string | null
  groupName: string | null

  /** 进度相关 */
  progressPercentage: number
  progressSource: 'manual' | 'auto' | 'calculated'

  /** 核心指标 */
  metrics: SandboxMetricHighlight[]
}

/** 指标高亮卡片 */
export interface SandboxMetricHighlight {
  key: string
  label: string
  value: string | number
  trend?: 'up' | 'down' | 'stable'
  status?: 'normal' | 'warning' | 'danger' | 'success'
  description?: string
}

// ============ 执行脉搏 ============

/** 执行脉搏 */
export interface SandboxExecution {
  /** 任务统计 */
  taskStats: {
    total: number
    completed: number
    inProgress: number
    overdue: number
  }

  /** 状态分布 */
  statusDistribution: Array<{
    status: string
    count: number
    color: string
  }>

  /** 即将到期的任务 */
  upcomingTasks: SandboxTaskSummary[]

  /** 高风险任务 (紧急优先级、逾期、或有阻塞原因) */
  riskyTasks: SandboxTaskSummary[]

  /** 近期进展 */
  recentProgress: SandboxTaskSummary[]
}

/** 任务摘要 */
export interface SandboxTaskSummary {
  id: string
  title: string
  status: string
  priority: string
  dueDate: string | null
  assignee: string | null
  tags?: string[]
  isOverdue?: boolean
  isUrgent?: boolean // 是否为紧急任务
  blockedReason?: string | null // 阻塞原因(如果有)
}

/**
 * 判断任务是否有风险
 * 风险条件: 逾期、紧急、或有阻塞原因
 */
export function isTaskRisky(task: SandboxTaskSummary): boolean {
  return (
    !!task.isOverdue ||
    !!task.isUrgent ||
    (!!task.blockedReason && task.blockedReason.trim() !== '')
  )
}

// ============ 节奏与里程碑 ============

/** 节奏与里程碑 */
export interface SandboxSchedule {
  /** 时间轴 */
  timeline: {
    startDate: string | null
    plannedEndDate: string | null
    actualEndDate: string | null
    daysElapsed: number
    daysRemaining: number
    progressPercentage: number
  }

  /** 里程碑列表 */
  milestones: SandboxMilestone[]

  /** 即将到来的里程碑 */
  upcomingMilestone: SandboxMilestone | null
}

/** 里程碑 */
export interface SandboxMilestone {
  id: string
  title: string
  status: 'pending' | 'in_progress' | 'completed' | 'delayed'
  plannedDate: string | null
  actualDate: string | null
  description: string | null
  daysUntil?: number
}

// ============ 战略对齐 (OKR) ============

/** 战略对齐 */
export interface SandboxStrategy {
  objective: string | null
  keyResults: SandboxKeyResult[]
}

/** 关键结果 */
export interface SandboxKeyResult {
  id: string
  description: string
  currentValue: number
  targetValue: number
  unit: string
  progress: number
  owner: string | null
  status: 'on_track' | 'at_risk' | 'achieved' | 'not_started'
}

// ============ 预算与成本 ============

/** 预算与成本 */
export interface SandboxBudget {
  totalBudget: number
  usedBudget: number
  remainingBudget: number
  utilizationRate: number
  cpi: number | null // Cost Performance Index
  status: 'normal' | 'warning' | 'over_budget' | 'not_configured'
  currency: string
}

// ============ 团队协作 ============

/** 团队协作 */
export interface SandboxTeam {
  totalMembers: number
  averageUtilization: number
  keyRoles: string[]
  members: SandboxTeamMember[]
}

/** 团队成员 */
export interface SandboxTeamMember {
  id: string
  name: string
  email: string
  role: string
  department: string | null
  avatarUrl: string | null
  allocatedHours: number
  actualHours: number
  utilization: number
  status: 'available' | 'busy' | 'overloaded'
}

// ============ 风险雷达 ============

/** 风险雷达 */
export interface SandboxRisks {
  totalRisks: number
  highSeverity: number
  mediumSeverity: number
  lowSeverity: number
  risks: SandboxRisk[]
}

/** 风险卡片 */
export interface SandboxRisk {
  id: string
  title: string
  severity: 'high' | 'medium' | 'low'
  status: 'identified' | 'monitoring' | 'mitigating' | 'resolved'
  owner: string | null
  followUpDate: string | null
  description: string | null
  mitigationStrategy: string | null
  impact?: string
  probability?: string
}

// ============ 关键文档 ============

/** 文档槽位类型 */
export type DocumentSlotType = 'background' | 'process' | 'decision' | 'value'

/** 文档槽位 */
export interface DocumentSlot {
  type: DocumentSlotType
  label: string
  icon: string
  description: string
  document: SandboxDocument | null // 该槽位的文档（可能为空）
}

/** 关键文档 */
export interface SandboxDocuments {
  totalDocuments: number
  slots: DocumentSlot[] // 4 个固定槽位
  otherDocuments: SandboxDocument[] // 其他未分类文档
}

/** 文档摘要 */
export interface SandboxDocument {
  id: string
  title: string
  type: 'notebook' | 'file' | 'link'
  category: string | null
  documentType?: DocumentSlotType | null // 文档所属槽位类型
  updatedAt: string
  author: string | null
  url?: string
}

// ============ AI 场景顾问 ============

/** AI 场景顾问 */
export interface SandboxAI {
  /** 背景上下文 */
  context: string

  /** 常用提问推荐 */
  prompts: Array<{
    id: string
    question: string
    category: string
  }>

  /** 对话历史 (可选) */
  conversations?: Array<{
    question: string
    answer: string
    sources?: string[]
    timestamp: string
  }>
}

// ============ 完整数据结构 ============

/** 项目沙盘完整数据 */
export interface ProjectSandboxData {
  overview: SandboxOverview
  execution: SandboxExecution
  schedule: SandboxSchedule
  strategy: SandboxStrategy
  budget: SandboxBudget
  team: SandboxTeam
  risks: SandboxRisks
  documents: SandboxDocuments
  ai: SandboxAI

  /** 元数据 */
  metadata: {
    lastUpdated: string
    dataSource: string
    version: string
  }
}

/** API 响应类型 */
export interface ProjectSandboxResponse {
  data?: ProjectSandboxData
  error?: string
  status: 'success' | 'error'
}
