/**
 * 项目沙盘数据服务层
 * 负责聚合项目、任务、预算、团队、风险等多个维度的数据
 */

import { createClient } from '@/lib/supabase/server'
import type {
  ProjectSandboxData,
  SandboxOverview,
  SandboxExecution,
  SandboxSchedule,
  SandboxStrategy,
  SandboxBudget,
  SandboxTeam,
  SandboxRisks,
  SandboxDocuments,
  SandboxAI,
  SandboxTaskSummary,
  SandboxMilestone,
  SandboxKeyResult,
  SandboxTeamMember,
  SandboxRisk,
  SandboxDocument,
  SandboxMetricHighlight,
} from '@/types/project-sandbox'

/**
 * 获取项目沙盘完整数据
 */
export async function getProjectSandboxData(
  projectId: string
): Promise<ProjectSandboxData> {
  const supabase = await createClient()

  // 并行查询所有数据
  const [
    projectResult,
    tasksResult,
    budgetResult,
    membersResult,
    milestonesResult,
    risksResult,
    notebooksResult,
  ] = await Promise.all([
    // 1. 项目基础信息
    supabase
      .from('projects')
      .select(
        `
        *,
        project_groups(name)
      `
      )
      .eq('id', projectId)
      .single(),

    // 2. 任务列表
    supabase
      .from('tasks')
      .select('*')
      .eq('project_id', projectId)
      .order('due_date', { ascending: true }),

    // 3. 预算信息
    supabase
      .from('project_budgets')
      .select('*')
      .eq('project_id', projectId)
      .single(),

    // 4. 团队成员
    supabase
      .from('project_members')
      .select(
        `
        *,
        users:user_id(id, email, name, avatar_url)
      `
      )
      .eq('project_id', projectId),

    // 5. 里程碑
    supabase
      .from('project_milestones')
      .select('*')
      .eq('project_id', projectId)
      .order('planned_date', { ascending: true }),

    // 6. 风险
    supabase
      .from('project_risks')
      .select('*')
      .eq('project_id', projectId)
      .order('severity', { ascending: false }),

    // 7. 笔记本(关键文档)
    supabase
      .from('notebooks')
      .select('*')
      .eq('project_id', projectId)
      .order('updated_at', { ascending: false })
      .limit(10),
  ])

  // 检查项目是否存在
  if (projectResult.error || !projectResult.data) {
    throw new Error('项目不存在或无权访问')
  }

  const project = projectResult.data
  const tasks = tasksResult.data || []
  const budget = budgetResult.data
  const members = membersResult.data || []
  const milestones = milestonesResult.data || []
  const risks = risksResult.data || []
  const notebooks = notebooksResult.data || []

  // 构建各个模块的数据
  const overview = buildOverview(project, tasks)
  const execution = buildExecution(tasks)
  const schedule = buildSchedule(project, milestones)
  const strategy = buildStrategy(project)
  const budgetData = buildBudget(budget, project)
  const team = buildTeam(members)
  const risksData = buildRisks(risks, project)
  const documents = buildDocuments(notebooks)
  const ai = buildAI(project, tasks, budget, risks, documents)

  return {
    overview,
    execution,
    schedule,
    strategy,
    budget: budgetData,
    team,
    risks: risksData,
    documents,
    ai,
    metadata: {
      lastUpdated: new Date().toISOString(),
      dataSource: 'supabase',
      version: '1.0',
    },
  }
}

/**
 * 构建项目总览
 */
function buildOverview(project: any, tasks: any[]): SandboxOverview {
  // 计算进度 (优先使用手动进度,其次自动进度,最后基于任务完成率)
  let progressPercentage = 0
  let progressSource: 'manual' | 'auto' | 'calculated' = 'calculated'

  if (project.progress_percentage !== null && project.progress_percentage !== undefined) {
    progressPercentage = project.progress_percentage
    progressSource = 'manual'
  } else if (project.progress_auto !== null && project.progress_auto !== undefined) {
    progressPercentage = project.progress_auto
    progressSource = 'auto'
  } else if (tasks.length > 0) {
    const completedTasks = tasks.filter((t) => t.status === 'done').length
    progressPercentage = Math.round((completedTasks / tasks.length) * 100)
    progressSource = 'calculated'
  }

  // 构建核心指标
  const urgentTasks = tasks.filter((t) => t.priority === 'urgent' && t.status !== 'done').length
  const metrics: SandboxMetricHighlight[] = [
    {
      key: 'progress',
      label: '整体进度',
      value: `${progressPercentage}%`,
      status: progressPercentage >= 80 ? 'success' : progressPercentage >= 50 ? 'normal' : 'warning',
    },
    {
      key: 'tasks',
      label: '任务完成度',
      value: `${tasks.filter((t) => t.status === 'done').length}/${tasks.length}`,
      status: 'normal',
    },
    {
      key: 'overdue',
      label: '逾期任务',
      value: tasks.filter(
        (t) => t.due_date && new Date(t.due_date) < new Date() && t.status !== 'done'
      ).length,
      status: 'warning',
    },
    {
      key: 'urgent',
      label: '紧急任务',
      value: urgentTasks,
      status: urgentTasks > 0 ? 'danger' : 'success',
    },
  ]

  return {
    projectId: project.id,
    projectName: project.name,
    description: project.description,
    status: project.status,
    priority: project.priority,
    owner: project.owner,
    groupName: project.project_groups?.name || null,
    progressPercentage,
    progressSource,
    metrics,
  }
}

/**
 * 构建执行脉搏
 */
function buildExecution(tasks: any[]): SandboxExecution {
  const now = new Date()

  // 任务统计
  const taskStats = {
    total: tasks.length,
    completed: tasks.filter((t) => t.status === 'done').length,
    inProgress: tasks.filter((t) => t.status === 'in_progress').length,
    overdue: tasks.filter(
      (t) => t.due_date && new Date(t.due_date) < now && t.status !== 'done'
    ).length,
  }

  // 状态分布
  const statusMap = new Map<string, number>()
  tasks.forEach((t) => {
    statusMap.set(t.status, (statusMap.get(t.status) || 0) + 1)
  })

  const statusDistribution = Array.from(statusMap.entries()).map(([status, count]) => ({
    status,
    count,
    color: getStatusColor(status),
  }))

  // 即将到期的任务 (7天内)
  const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
  const upcomingTasks = tasks
    .filter(
      (t) =>
        t.due_date &&
        new Date(t.due_date) <= sevenDaysLater &&
        new Date(t.due_date) >= now &&
        t.status !== 'done'
    )
    .slice(0, 5)
    .map(mapToTaskSummary)

  // 高风险任务 (紧急优先级、逾期、或有阻塞原因)
  const riskyTasks = tasks
    .filter((t) => {
      if (t.status === 'done') return false
      const isUrgent = t.priority === 'urgent'
      const isOverdue = t.due_date && new Date(t.due_date) < now
      const hasBlockedReason = t.blocked_reason && t.blocked_reason.trim() !== ''
      return isUrgent || isOverdue || hasBlockedReason
    })
    .sort((a, b) => {
      // 计算风险分数,优先显示最高风险任务
      const getRiskScore = (task: any) => {
        let score = 0
        if (task.blocked_reason && task.blocked_reason.trim() !== '') score += 3 // 有阻塞原因
        if (task.priority === 'urgent') score += 2 // 紧急任务
        if (task.due_date && new Date(task.due_date) < now) score += 2 // 逾期
        return score
      }
      return getRiskScore(b) - getRiskScore(a) // 按风险分数降序
    })
    .slice(0, 5)
    .map(mapToTaskSummary)

  // 近期进展 (最近完成的任务)
  const recentProgress = tasks
    .filter((t) => t.status === 'done')
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
    .slice(0, 5)
    .map(mapToTaskSummary)

  return {
    taskStats,
    statusDistribution,
    upcomingTasks,
    riskyTasks,
    recentProgress,
  }
}

/**
 * 构建节奏与里程碑
 */
function buildSchedule(project: any, milestones: any[]): SandboxSchedule {
  const now = new Date()

  // 时间轴
  const startDate = project.start_date
  const plannedEndDate = project.estimated_end_date
  const actualEndDate = project.actual_end_date

  let daysElapsed = 0
  let daysRemaining = 0
  let timeProgressPercentage = 0

  if (startDate) {
    const start = new Date(startDate)
    // 夹紧 daysElapsed：不能为负数
    daysElapsed = Math.max(
      0,
      Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))
    )

    if (plannedEndDate) {
      const end = new Date(plannedEndDate)
      const totalDays = Math.max(
        1, // 避免除以0
        Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))
      )

      // 夹紧 daysRemaining：不能为负数
      daysRemaining = Math.max(
        0,
        Math.floor((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      )

      // 夹紧 timeProgressPercentage：0-100 之间
      timeProgressPercentage = Math.max(0, Math.min(100, Math.round((daysElapsed / totalDays) * 100)))
    }
  }

  // 里程碑列表
  const mappedMilestones = milestones.map((m): SandboxMilestone => {
    let status: SandboxMilestone['status'] = 'pending'
    if (m.status === 'completed') {
      status = 'completed'
    } else if (m.status === 'in_progress') {
      status = 'in_progress'
    } else if (m.planned_date && new Date(m.planned_date) < now) {
      status = 'delayed'
    }

    let daysUntil: number | undefined
    if (m.planned_date && status !== 'completed') {
      daysUntil = Math.floor(
        (new Date(m.planned_date).getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
      )
    }

    return {
      id: m.id,
      title: m.title,
      status,
      plannedDate: m.planned_date,
      actualDate: m.actual_date,
      description: m.description,
      daysUntil,
    }
  })

  // 即将到来的里程碑 (最近的未完成里程碑)
  const upcomingMilestone =
    mappedMilestones.find((m) => m.status !== 'completed' && m.daysUntil !== undefined) || null

  return {
    timeline: {
      startDate,
      plannedEndDate,
      actualEndDate,
      daysElapsed,
      daysRemaining,
      progressPercentage: timeProgressPercentage,
    },
    milestones: mappedMilestones,
    upcomingMilestone,
  }
}

/**
 * 构建战略对齐 (OKR)
 */
function buildStrategy(project: any): SandboxStrategy {
  const objective = project.okr_objective || null
  const keyResultsData = project.okr_key_results || []

  const keyResults: SandboxKeyResult[] = keyResultsData.map((kr: any, index: number) => {
    const progress = kr.target_value
      ? Math.round((kr.current_value / kr.target_value) * 100)
      : 0

    let status: SandboxKeyResult['status'] = 'not_started'
    if (progress >= 100) {
      status = 'achieved'
    } else if (progress >= 70) {
      status = 'on_track'
    } else if (progress > 0) {
      status = 'at_risk'
    }

    return {
      id: `kr-${index}`,
      description: kr.description || kr.key_result,
      currentValue: kr.current_value || 0,
      targetValue: kr.target_value || 100,
      unit: kr.unit || '',
      progress,
      owner: kr.owner || null,
      status,
    }
  })

  return {
    objective,
    keyResults,
  }
}

/**
 * 构建预算与成本
 */
function buildBudget(budget: any, project: any): SandboxBudget {
  if (!budget) {
    return {
      totalBudget: 0,
      usedBudget: 0,
      remainingBudget: 0,
      utilizationRate: 0,
      cpi: null,
      status: 'not_configured',
      currency: 'CNY',
    }
  }

  const totalBudget = budget.total_budget || 0
  const usedBudget = budget.used_budget || 0
  const remainingBudget = totalBudget - usedBudget
  const utilizationRate = totalBudget > 0 ? (usedBudget / totalBudget) * 100 : 0

  // CPI (Cost Performance Index) = EV / AC
  // 这里简化为: 进度百分比 / 预算使用率
  let cpi: number | null = null
  if (utilizationRate > 0 && project.progress_percentage) {
    cpi = project.progress_percentage / utilizationRate
  }

  // 状态判断
  let status: SandboxBudget['status'] = 'normal'
  if (utilizationRate > 100) {
    status = 'over_budget'
  } else if (utilizationRate > 90) {
    status = 'warning'
  }

  return {
    totalBudget,
    usedBudget,
    remainingBudget,
    utilizationRate: Math.round(utilizationRate),
    cpi: cpi ? Math.round(cpi * 100) / 100 : null,
    status,
    currency: budget.currency || 'CNY',
  }
}

/**
 * 构建团队协作
 */
function buildTeam(members: any[]): SandboxTeam {
  const mappedMembers: SandboxTeamMember[] = members.map((m) => {
    const allocatedHours = m.allocated_hours || 0
    const actualHours = m.actual_hours || 0
    const utilization = allocatedHours > 0 ? (actualHours / allocatedHours) * 100 : 0

    let status: SandboxTeamMember['status'] = 'available'
    if (utilization > 100) {
      status = 'overloaded'
    } else if (utilization > 80) {
      status = 'busy'
    }

    return {
      id: m.user_id,
      name: m.users?.name || m.users?.email || 'Unknown',
      email: m.users?.email || '',
      role: m.role,
      department: m.department || null,
      avatarUrl: m.users?.avatar_url || null,
      allocatedHours,
      actualHours,
      utilization: Math.round(utilization),
      status,
    }
  })

  const averageUtilization =
    mappedMembers.length > 0
      ? Math.round(
          mappedMembers.reduce((sum, m) => sum + m.utilization, 0) / mappedMembers.length
        )
      : 0

  const keyRoles = ['owner', 'admin', 'manager']
    .filter((role) => mappedMembers.some((m) => m.role === role))
    .map((role) => {
      const count = mappedMembers.filter((m) => m.role === role).length
      return `${count} ${role}${count > 1 ? 's' : ''}`
    })

  return {
    totalMembers: mappedMembers.length,
    averageUtilization,
    keyRoles,
    members: mappedMembers,
  }
}

/**
 * 构建风险雷达
 */
function buildRisks(risks: any[], project: any): SandboxRisks {
  const mappedRisks: SandboxRisk[] = risks.map((r) => ({
    id: r.id,
    title: r.title,
    severity: r.severity || 'medium',
    status: r.status || 'identified',
    owner: r.owner || null,
    followUpDate: r.follow_up_date || null,
    description: r.description || null,
    mitigationStrategy: r.mitigation_strategy || null,
    impact: r.impact || null,
    probability: r.probability || null,
  }))

  // 合并项目 JSON 中的风险
  if (project.risks && Array.isArray(project.risks)) {
    project.risks.forEach((r: any, index: number) => {
      mappedRisks.push({
        id: `project-risk-${index}`,
        title: r.title || r.description || '未命名风险',
        severity: r.severity || 'medium',
        status: r.status || 'identified',
        owner: r.owner || null,
        followUpDate: null,
        description: r.description || null,
        mitigationStrategy: r.mitigation || null,
        impact: r.impact || null,
        probability: r.probability || null,
      })
    })
  }

  const highSeverity = mappedRisks.filter((r) => r.severity === 'high').length
  const mediumSeverity = mappedRisks.filter((r) => r.severity === 'medium').length
  const lowSeverity = mappedRisks.filter((r) => r.severity === 'low').length

  return {
    totalRisks: mappedRisks.length,
    highSeverity,
    mediumSeverity,
    lowSeverity,
    risks: mappedRisks,
  }
}

/**
 * 构建关键文档（4 槽设计）
 */
function buildDocuments(notebooks: any[]): SandboxDocuments {
  // 定义 4 个固定槽位
  const slotConfigs = [
    {
      type: 'background' as const,
      label: '背景',
      icon: '📋',
      description: '项目背景、目标、范围',
      keywords: ['背景', 'background', '目标', 'goal', '范围', 'scope'],
    },
    {
      type: 'process' as const,
      label: '进程',
      icon: '🔄',
      description: '流程、计划、进度',
      keywords: ['进程', 'process', '流程', 'workflow', '计划', 'plan', '进度', 'progress'],
    },
    {
      type: 'decision' as const,
      label: '决策',
      icon: '🎯',
      description: '关键决策、方案、变更',
      keywords: ['决策', 'decision', '方案', 'solution', '变更', 'change'],
    },
    {
      type: 'value' as const,
      label: '价值',
      icon: '💎',
      description: '价值、收益、成果',
      keywords: ['价值', 'value', '收益', 'benefit', '成果', 'achievement'],
    },
  ]

  // 将 notebooks 转换为 SandboxDocument
  const allDocuments: SandboxDocument[] = notebooks.map((n) => {
    // 根据 category 或 title 匹配文档类型
    let documentType: typeof slotConfigs[number]['type'] | null = null
    const searchText = `${n.category || ''} ${n.title || ''}`.toLowerCase()

    for (const config of slotConfigs) {
      if (config.keywords.some((keyword) => searchText.includes(keyword.toLowerCase()))) {
        documentType = config.type
        break
      }
    }

    return {
      id: n.id,
      title: n.title,
      type: 'notebook' as const,
      category: n.category || null,
      documentType,
      updatedAt: n.updated_at,
      author: n.author || null,
      url: `/notebooks/${n.id}`,
    }
  })

  // 构建 4 个槽位
  const slots = slotConfigs.map((config) => {
    // 找到该槽位的第一个文档（按更新时间降序）
    const document = allDocuments
      .filter((d) => d.documentType === config.type)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0] || null

    return {
      type: config.type,
      label: config.label,
      icon: config.icon,
      description: config.description,
      document,
    }
  })

  // 未匹配到任何槽位的文档
  const otherDocuments = allDocuments.filter((d) => !d.documentType)

  return {
    totalDocuments: allDocuments.length,
    slots,
    otherDocuments,
  }
}

/**
 * 构建 AI 场景顾问
 */
function buildAI(project: any, tasks: any[], budget: any, risks: any[], documents?: SandboxDocuments): SandboxAI {
  const now = new Date()
  const overdueTasks = tasks.filter(
    (t: any) => t.due_date && new Date(t.due_date) < now && t.status !== 'done'
  ).length
  const urgentTasks = tasks.filter((t: any) => t.priority === 'urgent' && t.status !== 'done').length

  // 构建文档摘要（如果有）
  let documentSummary = ''
  if (documents && documents.totalDocuments > 0) {
    const filledSlots = documents.slots.filter(s => s.document).length
    const emptySlots = documents.slots.filter(s => !s.document).map(s => s.label).join('、')

    documentSummary = `
关键文档完整度: ${filledSlots}/4
缺失文档类型: ${emptySlots || '无'}
文档总数: ${documents.totalDocuments}
最近更新: ${documents.slots.find(s => s.document)?.document?.title || '暂无'}`
  }

  // 构建上下文摘要
  const context = `
项目名称: ${project.name}
项目状态: ${project.status}
项目进度: ${project.progress_percentage || 0}%
任务总数: ${tasks.length}
已完成: ${tasks.filter((t: any) => t.status === 'done').length}
进行中: ${tasks.filter((t: any) => t.status === 'in_progress').length}
逾期任务: ${overdueTasks}
紧急任务: ${urgentTasks}
预算状态: ${budget ? `已使用 ${budget.used_budget}/${budget.total_budget}` : '未配置'}
风险数量: ${risks.length}${documentSummary}
  `.trim()

  // 常用提问
  const prompts = [
    {
      id: 'health',
      question: '这个项目的总体健康状况如何?',
      category: '综合评估',
    },
    {
      id: 'upcoming',
      question: '即将到期的任务有哪些?我需要关注什么?',
      category: '任务管理',
    },
    {
      id: 'budget',
      question: '当前预算执行情况如何?有超支风险吗?',
      category: '预算分析',
    },
    {
      id: 'risks',
      question: '当前最需要关注的风险是什么?',
      category: '风险管理',
    },
    {
      id: 'progress',
      question: '进度是否符合预期?有延期风险吗?',
      category: '进度跟踪',
    },
    ...(documents && documents.totalDocuments > 0 ? [{
      id: 'documents',
      question: '项目文档是否完整?需要补充哪些关键文档?',
      category: '文档管理',
    }] : []),
  ]

  return {
    context,
    prompts,
  }
}

// ============ 辅助函数 ============

/**
 * 映射任务到摘要
 */
function mapToTaskSummary(task: any): SandboxTaskSummary {
  const now = new Date()
  const isOverdue = task.due_date ? new Date(task.due_date) < now && task.status !== 'done' : false
  const isUrgent = task.priority === 'urgent'
  const blockedReason = task.blocked_reason || null

  return {
    id: task.id,
    title: task.name,
    status: task.status,
    priority: task.priority,
    dueDate: task.due_date,
    assignee: task.owner,
    isOverdue,
    isUrgent,
    blockedReason,
  }
}

/**
 * 获取状态颜色
 */
function getStatusColor(status: string): string {
  const colorMap: Record<string, string> = {
    planning: '#6b7280',
    todo: '#3b82f6',
    in_progress: '#8b5cf6',
    done: '#10b981',
    pending: '#f59e0b',
    cancelled: '#94a3b8',
  }
  return colorMap[status] || '#6b7280'
}
