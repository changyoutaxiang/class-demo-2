import { useMemo } from 'react'
import type {
  ProjectDetail,
  RiskProject,
  ProjectGroup,
  ProjectGroupStats,
  ProjectGroupComparison
} from '@/types/stats'

/**
 * 项目组统计数据聚合Hook
 *
 * 从项目、风险数据中聚合计算项目组级别的统计指标
 *
 * @param projectGroups - 项目组列表
 * @param projects - 项目详情列表
 * @param risks - 风险项目列表
 * @returns 项目组统计数据数组
 */
export function useProjectGroupStats(
  projectGroups: ProjectGroup[],
  projects: ProjectDetail[],
  risks: RiskProject[]
): ProjectGroupStats[] {
  return useMemo(() => {
    // 如果没有项目组或项目数据,返回空数组
    if (!projectGroups.length || !projects.length) {
      return []
    }

    // 创建项目组ID到名称的映射
    const groupMap = new Map(
      projectGroups.map(g => [g.id, { name: g.name, description: g.description }])
    )

    // 创建项目组ID到风险数据的映射
    const risksByGroup = new Map<string, RiskProject[]>()
    risks.forEach(risk => {
      const groupRisks = risksByGroup.get(risk.project_group_id) || []
      groupRisks.push(risk)
      risksByGroup.set(risk.project_group_id, groupRisks)
    })

    // 按项目组聚合项目数据
    const groupStatsMap = new Map<string, ProjectGroupStats>()

    projects.forEach(project => {
      const groupId = project.project_group_id
      const groupInfo = groupMap.get(groupId)

      // 如果项目组不存在,跳过
      if (!groupInfo) return

      // 获取或创建项目组统计对象
      let stats = groupStatsMap.get(groupId)
      if (!stats) {
        stats = {
          group_id: groupId,
          group_name: groupInfo.name,
          group_description: groupInfo.description,
          project_count: 0,
          active_projects: 0,
          completed_projects: 0,
          planning_projects: 0,
          archived_projects: 0,
          avg_progress: 0,
          total_tasks: 0,
          completed_tasks: 0,
          task_completion_rate: 0,
          overdue_tasks: 0,
          high_risk_count: 0,
          critical_risk_count: 0,
          avg_risk_score: 0,
          risk_distribution: { low: 0, medium: 0, high: 0, critical: 0 },
          health_score: 0,
          projects: []
        }
        groupStatsMap.set(groupId, stats)
      }

      // 累加项目计数
      stats.project_count++
      stats.projects.push(project)

      // 累加状态计数
      switch (project.status) {
        case 'in_progress':
          stats.active_projects++
          break
        case 'completed':
          stats.completed_projects++
          break
        case 'planning':
          stats.planning_projects++
          break
        case 'archived':
          stats.archived_projects++
          break
      }

      // 累加进度 (添加数据验证)
      const validProgress = Math.max(0, Math.min(100, project.progress_percentage || 0))
      stats.avg_progress += validProgress

      // 累加任务统计 (添加数据验证)
      if (project.task_stats) {
        const totalTasks = Math.max(0, project.task_stats.total_tasks || 0)
        const completedTasks = Math.max(0, project.task_stats.completed_tasks || 0)
        const overdueTasks = Math.max(0, project.task_stats.overdue_tasks || 0)

        stats.total_tasks += totalTasks
        stats.completed_tasks += completedTasks
        stats.overdue_tasks += overdueTasks

        // 验证数据合理性
        if (completedTasks > totalTasks) {
          console.warn(`项目 ${project.id} (${project.name}) 完成任务数(${completedTasks})超过总任务数(${totalTasks})`)
        }
      }

      // 累加风险统计
      if (project.risk_info) {
        const riskLevel = project.risk_info.risk_level
        stats.risk_distribution[riskLevel]++

        if (riskLevel === 'high') stats.high_risk_count++
        if (riskLevel === 'critical') stats.critical_risk_count++
      }
    })

    // 计算派生指标
    groupStatsMap.forEach(stats => {
      // 计算平均进度
      stats.avg_progress = stats.project_count > 0
        ? Math.round(stats.avg_progress / stats.project_count)
        : 0

      // 计算任务完成率
      stats.task_completion_rate = stats.total_tasks > 0
        ? Math.round((stats.completed_tasks / stats.total_tasks) * 100)
        : 0

      // 计算平均风险分数
      const groupRisks = risksByGroup.get(stats.group_id) || []
      if (groupRisks.length > 0) {
        const totalRiskScore = groupRisks.reduce((sum, risk) => sum + risk.risk_score, 0)
        stats.avg_risk_score = Math.round(totalRiskScore / groupRisks.length)
      }

      // 计算健康度分数
      const breakdown = calculateHealthScore(stats)
      stats.health_score = breakdown.totalScore
      stats.health_score_breakdown = breakdown.breakdown
    })

    // 返回按项目组名称排序的数组
    return Array.from(groupStatsMap.values()).sort((a, b) =>
      a.group_name.localeCompare(b.group_name, 'zh-CN')
    )
  }, [projectGroups, projects, risks])
}

/**
 * 计算健康度分数 (0-100)
 *
 * 综合考虑进度、任务完成率、风险等级、逾期情况
 * 根据项目组状态使用不同的权重策略
 *
 * 健康度评分算法 v2.0
 *
 * 更新说明:
 * - 移除了工时相关的评分维度（不再使用粗略估算）
 * - 调整权重分配，更聚焦于真实可度量的指标
 *
 * 待办事项:
 * - TODO: 添加单元测试覆盖calculateHealthScore函数
 * - TODO: 收集用户反馈,微调权重配置
 */
function calculateHealthScore(stats: ProjectGroupStats): {
  totalScore: number
  breakdown: {
    progressScore: number
    taskCompletionScore: number
    riskScore: number
    overdueScore: number
  }
} {
  // 如果项目组全部完成,使用完成项目评分策略
  const isCompleted = stats.completed_projects === stats.project_count && stats.project_count > 0

  if (isCompleted) {
    // 已完成项目组: 重点关注最终质量
    const taskCompletionScore = stats.task_completion_rate * 0.6 // 60%权重
    const riskScore = calculateRiskScore(stats.risk_distribution, stats.project_count) * 0.4 // 40%权重

    return {
      totalScore: Math.round(taskCompletionScore + riskScore),
      breakdown: {
        progressScore: 0, // 已完成不需要进度分数
        taskCompletionScore: Math.round(taskCompletionScore),
        riskScore: Math.round(riskScore),
        overdueScore: 0 // 已完成不需要逾期分数
      }
    }
  }

  // 进行中项目组: 综合评估
  const progressScore = stats.avg_progress * 0.25 // 25%权重
  const taskCompletionScore = stats.task_completion_rate * 0.25 // 25%权重
  const riskScore = calculateRiskScore(stats.risk_distribution, stats.project_count) * 0.35 // 35%权重 (风险最关键)
  const overdueScore = calculateOverdueScore(stats.overdue_tasks, stats.total_tasks) * 0.15 // 15%权重

  return {
    totalScore: Math.round(progressScore + taskCompletionScore + riskScore + overdueScore),
    breakdown: {
      progressScore: Math.round(progressScore),
      taskCompletionScore: Math.round(taskCompletionScore),
      riskScore: Math.round(riskScore),
      overdueScore: Math.round(overdueScore)
    }
  }
}

/**
 * 计算风险分数 (0-100, 越高越健康)
 *
 * 使用指数权重突出高风险影响,critical项目额外扣分
 */
function calculateRiskScore(
  distribution: { low: number; medium: number; high: number; critical: number },
  totalProjects: number
): number {
  if (totalProjects === 0) return 100

  // 指数权重: critical影响远大于low
  const weightedRisk =
    distribution.low * 1 +
    distribution.medium * 4 +  // 2^2
    distribution.high * 9 +    // 3^2
    distribution.critical * 16 // 4^2

  const maxRisk = totalProjects * 16 // 最差情况: 全是critical

  // 额外惩罚: 每个critical项目额外扣5分
  const criticalPenalty = distribution.critical * 5

  const baseScore = (1 - weightedRisk / maxRisk) * 100
  return Math.max(0, Math.round(baseScore - criticalPenalty))
}

/**
 * 计算逾期分数 (0-100, 越高越健康)
 *
 * 逾期任务占比越高,扣分越严重
 */
function calculateOverdueScore(overdueTasks: number, totalTasks: number): number {
  if (totalTasks === 0) return 100

  const overdueRate = (overdueTasks / totalTasks) * 100

  if (overdueRate === 0) return 100
  if (overdueRate <= 5) return 90
  if (overdueRate <= 10) return 70
  if (overdueRate <= 20) return 50
  if (overdueRate <= 30) return 30
  return 10
}

/**
 * 生成项目组对比数据 (用于图表展示)
 */
export function useProjectGroupComparison(
  groupStats: ProjectGroupStats[]
): ProjectGroupComparison[] {
  return useMemo(() => {
    return groupStats.map(stats => ({
      group_id: stats.group_id,
      group_name: stats.group_name,
      project_count: stats.project_count,
      avg_progress: stats.avg_progress,
      high_risk_count: stats.high_risk_count + stats.critical_risk_count,
      task_completion_rate: stats.task_completion_rate
    }))
  }, [groupStats])
}
