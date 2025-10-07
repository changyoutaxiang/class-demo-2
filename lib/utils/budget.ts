import type { Task } from '@/types'

// 预算汇总计算工具函数

export interface BudgetSummary {
  totalBudget: number
  allocatedBudget: number
  unallocatedBudget: number
  tasksEstimatedCost: number
  tasksActualCost: number
  budgetUtilization: number
  costPerformance: number
}

/**
 * 计算项目预算汇总信息
 * @param totalBudget 项目总预算
 * @param tasks 项目下的所有任务
 * @returns 预算汇总信息
 */
export function calculateBudgetSummary(
  totalBudget: number = 0,
  tasks: Pick<Task, 'estimated_cost' | 'actual_cost'>[] | Task[] = []
): BudgetSummary {
  // 计算任务预估成本总和
  const tasksEstimatedCost = tasks.reduce((sum, task) => {
    return sum + (task.estimated_cost || 0)
  }, 0)

  // 计算任务实际成本总和
  const tasksActualCost = tasks.reduce((sum, task) => {
    return sum + (task.actual_cost || 0)
  }, 0)

  // 已分配预算 = 任务预估成本总和
  const allocatedBudget = tasksEstimatedCost

  // 未分配预算 = 项目总预算 - 已分配预算
  const unallocatedBudget = Math.max(0, totalBudget - allocatedBudget)

  // 预算使用率 = 已分配预算 / 项目总预算 * 100
  const budgetUtilization = totalBudget > 0 ? (allocatedBudget / totalBudget) * 100 : 0

  // 成本绩效指数 = 预算工作完成价值 / 实际工作成本
  // 这里简化为 预估成本 / 实际成本，> 1 表示成本控制良好，< 1 表示超预算
  const costPerformance = tasksActualCost > 0 ? tasksEstimatedCost / tasksActualCost : 1

  return {
    totalBudget,
    allocatedBudget,
    unallocatedBudget,
    tasksEstimatedCost,
    tasksActualCost,
    budgetUtilization: Math.round(budgetUtilization * 100) / 100, // 保留2位小数
    costPerformance: Math.round(costPerformance * 100) / 100 // 保留2位小数
  }
}

/**
 * 计算任务成本偏差
 * @param estimatedCost 预估成本
 * @param actualCost 实际成本
 * @returns 成本偏差
 */
export function calculateCostVariance(
  estimatedCost: number = 0,
  actualCost: number = 0
): number {
  return actualCost - estimatedCost
}

/**
 * 检查任务预算是否超出项目可用预算
 * @param taskEstimatedCost 任务预估成本
 * @param projectTotalBudget 项目总预算
 * @param currentAllocatedBudget 当前已分配预算
 * @param excludeTaskId 排除的任务ID（编辑时使用）
 * @returns 是否超出预算
 */
export function validateTaskBudget(
  taskEstimatedCost: number,
  projectTotalBudget: number = 0,
  currentAllocatedBudget: number = 0,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  excludeTaskId?: string
): {
  isValid: boolean
  availableBudget: number
  message?: string
} {
  const availableBudget = projectTotalBudget - currentAllocatedBudget

  if (taskEstimatedCost <= availableBudget) {
    return {
      isValid: true,
      availableBudget
    }
  }

  return {
    isValid: false,
    availableBudget,
    message: `任务预算超出可用额度。可用预算：¥${availableBudget.toLocaleString()}，请求预算：¥${taskEstimatedCost.toLocaleString()}`
  }
}

/**
 * 格式化预算数字为易读字符串
 * @param amount 金额
 * @param currency 货币符号
 * @returns 格式化后的字符串
 */
export function formatBudget(amount: number, currency: string = '¥'): string {
  if (amount === 0) return `${currency}0`
  if (amount < 1000) return `${currency}${amount.toFixed(0)}`
  if (amount < 1000000) return `${currency}${(amount / 1000).toFixed(1)}K`
  return `${currency}${(amount / 1000000).toFixed(1)}M`
}

/**
 * 获取预算使用率的颜色等级
 * @param utilization 使用率百分比
 * @returns 颜色类名
 */
export function getBudgetUtilizationColor(utilization: number): string {
  if (utilization <= 50) return 'text-green-500'
  if (utilization <= 80) return 'text-yellow-500'
  if (utilization <= 100) return 'text-orange-500'
  return 'text-red-500'
}

/**
 * 获取成本绩效的颜色等级
 * @param performance 成本绩效指数
 * @returns 颜色类名
 */
export function getCostPerformanceColor(performance: number): string {
  if (performance >= 1.1) return 'text-green-500' // 成本控制很好
  if (performance >= 0.9) return 'text-yellow-500' // 成本控制正常
  return 'text-red-500' // 成本超支
}