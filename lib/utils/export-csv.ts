import type { ProjectGroupStats } from '@/types/stats'

/**
 * CSV导出工具函数
 */

/**
 * 将字符串转义为CSV安全格式
 */
function escapeCSVValue(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ''

  const str = String(value)

  // 如果包含逗号、引号或换行符，需要用引号包裹，并转义内部引号
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`
  }

  return str
}

/**
 * 导出项目组统计数据为CSV
 */
export function exportProjectGroupStatsToCSV(
  groupStats: ProjectGroupStats[],
  filename: string = `project-stats-${new Date().toISOString().split('T')[0]}.csv`
) {
  // CSV表头
  const headers = [
    '项目组',
    '项目数',
    '活跃项目',
    '已完成项目',
    '平均进度',
    '健康度分数',
    '任务总数',
    '已完成任务',
    '任务完成率',
    '逾期任务',
    '严重风险数',
    '高风险数',
    '平均风险分',
    '问题诊断',
    '建议行动'
  ]

  // 构建CSV内容
  const rows = groupStats.map(group => {
    // 生成问题诊断
    const issues: string[] = []
    if (group.health_score < 50) issues.push('健康度低')
    if (group.critical_risk_count > 0) issues.push(`${group.critical_risk_count}个严重风险`)
    if (group.high_risk_count > 0) issues.push(`${group.high_risk_count}个高风险`)
    if (group.overdue_tasks > 0) issues.push(`${group.overdue_tasks}个任务逾期`)
    if (group.task_completion_rate < 50) issues.push('完成率低')

    const diagnosis = issues.length > 0 ? issues.join('；') : '运行正常'

    // 生成建议行动
    let action = '继续保持当前进度'
    if (group.health_score < 40) {
      action = '立即介入，评估资源需求，调整计划或增加支援'
    } else if (group.health_score < 60) {
      action = '密切关注，准备应急方案'
    } else if (group.critical_risk_count > 0) {
      action = '优先处理严重风险项目，制定缓解措施'
    } else if (group.overdue_tasks > 5) {
      action = '重新评估任务优先级，必要时调整截止日期'
    }

    return [
      escapeCSVValue(group.group_name),
      escapeCSVValue(group.project_count),
      escapeCSVValue(group.active_projects),
      escapeCSVValue(group.completed_projects),
      escapeCSVValue(`${group.avg_progress}%`),
      escapeCSVValue(group.health_score),
      escapeCSVValue(group.total_tasks),
      escapeCSVValue(group.completed_tasks),
      escapeCSVValue(`${group.task_completion_rate}%`),
      escapeCSVValue(group.overdue_tasks),
      escapeCSVValue(group.critical_risk_count),
      escapeCSVValue(group.high_risk_count),
      escapeCSVValue(group.avg_risk_score),
      escapeCSVValue(diagnosis),
      escapeCSVValue(action)
    ].join(',')
  })

  // 组合完整CSV
  const csv = [
    headers.join(','),
    ...rows
  ].join('\n')

  // 添加BOM以支持Excel正确显示中文
  const BOM = '\uFEFF'
  const csvWithBOM = BOM + csv

  // 创建Blob并触发下载
  const blob = new Blob([csvWithBOM], { type: 'text/csv;charset=utf-8;' })
  const link = document.createElement('a')
  const url = URL.createObjectURL(blob)

  link.setAttribute('href', url)
  link.setAttribute('download', filename)
  link.style.visibility = 'hidden'

  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)

  URL.revokeObjectURL(url)
}

/**
 * 导出优先处理列表为CSV
 */
export function exportPriorityListToCSV(
  groupStats: ProjectGroupStats[],
  filename: string = `priority-list-${new Date().toISOString().split('T')[0]}.csv`
) {
  // 计算优先级分数（与PriorityActionList组件中的算法一致）
  const priorityItems = groupStats
    .map(group => {
      const healthPenalty = 100 - group.health_score
      const riskPenalty = (group.critical_risk_count * 30) + (group.high_risk_count * 15)
      const overdueRate = group.total_tasks > 0
        ? (group.overdue_tasks / group.total_tasks) * 100
        : 0
      const overduePenalty = overdueRate * 0.5
      const projectWeight = Math.min(group.active_projects / 5, 1)
      const priorityScore = (
        (healthPenalty * 0.4) +
        (riskPenalty * 0.4) +
        (overduePenalty * 0.2)
      ) * (0.5 + projectWeight * 0.5)

      return {
        ...group,
        priorityScore: Math.round(priorityScore),
        overdueRate: Math.round(overdueRate)
      }
    })
    .filter(item => item.priorityScore > 20)
    .sort((a, b) => b.priorityScore - a.priorityScore)
    .slice(0, 10) // 导出前10个

  // CSV表头
  const headers = [
    '优先级排名',
    '紧急程度',
    '项目组',
    '优先级分数',
    '健康度',
    '严重风险',
    '高风险',
    '逾期任务',
    '逾期率',
    '活跃项目',
    '问题描述',
    '建议行动'
  ]

  // 构建CSV内容
  const rows = priorityItems.map((item, index) => {
    const urgencyLevel =
      item.priorityScore >= 70 ? '紧急' :
      item.priorityScore >= 50 ? '重要' :
      item.priorityScore >= 30 ? '关注' : '一般'

    const issues: string[] = []
    if (item.health_score < 50) issues.push('健康度严重偏低')
    if (item.critical_risk_count > 0) issues.push(`存在${item.critical_risk_count}个严重风险`)
    if (item.overdueRate > 30) issues.push(`${item.overdueRate}%任务逾期`)
    if (item.task_completion_rate < 40) issues.push('任务完成率低')

    const problemDesc = issues.length > 0 ? issues.join('；') : '需要关注'

    let action = '继续保持关注'
    if (item.health_score < 40) {
      action = '立即介入，评估资源需求，调整计划或增加支援'
    } else if (item.critical_risk_count > 0) {
      action = '优先处理严重风险，制定缓解措施'
    } else if (item.overdueRate > 30) {
      action = '重新评估任务优先级和截止日期'
    }

    return [
      escapeCSVValue(index + 1),
      escapeCSVValue(urgencyLevel),
      escapeCSVValue(item.group_name),
      escapeCSVValue(item.priorityScore),
      escapeCSVValue(item.health_score),
      escapeCSVValue(item.critical_risk_count),
      escapeCSVValue(item.high_risk_count),
      escapeCSVValue(item.overdue_tasks),
      escapeCSVValue(`${item.overdueRate}%`),
      escapeCSVValue(item.active_projects),
      escapeCSVValue(problemDesc),
      escapeCSVValue(action)
    ].join(',')
  })

  // 组合完整CSV
  const csv = [
    headers.join(','),
    ...rows
  ].join('\n')

  // 添加BOM以支持Excel正确显示中文
  const BOM = '\uFEFF'
  const csvWithBOM = BOM + csv

  // 创建Blob并触发下载
  const blob = new Blob([csvWithBOM], { type: 'text/csv;charset=utf-8;' })
  const link = document.createElement('a')
  const url = URL.createObjectURL(blob)

  link.setAttribute('href', url)
  link.setAttribute('download', filename)
  link.style.visibility = 'hidden'

  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)

  URL.revokeObjectURL(url)
}
