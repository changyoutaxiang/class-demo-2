/**
 * 预算管理工具函数
 */

import { ProjectBudget } from '@/types/professional';
import type { Task } from '@/types';

export interface BudgetRiskAnalysis {
  difference: number;
  differencePercent: number;
  cpi: number;
  isRisk: boolean;
  riskType: 'overbudget' | 'lowefficiency' | 'none';
}

export interface BudgetSummary {
  totalBudget: number;
  allocatedBudget: number;
  unallocatedBudget: number;
  tasksEstimatedCost: number;
  tasksActualCost: number;
  budgetUtilization: number;
  costPerformance: number;
}

function toCents(yuan: number): number {
  return Math.round(yuan * 100);
}

function toYuan(cents: number): number {
  return cents / 100;
}

export function analyzeBudgetRisk(budget: ProjectBudget): BudgetRiskAnalysis {
  const plannedCents = toCents(budget.total_budget || budget.planned_value || 0);
  const actualCents = toCents(budget.actual_cost || 0);
  const earnedCents = toCents(budget.earned_value || 0);

  const differenceCents = plannedCents - actualCents;
  const difference = toYuan(differenceCents);

  const differencePercent = plannedCents === 0
    ? 0
    : ((actualCents - plannedCents) / plannedCents) * 100;

  const cpi = actualCents === 0 ? 0 : earnedCents / actualCents;

  const isOverBudget = difference < 0;
  const isLowEfficiency = cpi < 0.9 && cpi > 0;

  return {
    difference,
    differencePercent,
    cpi,
    isRisk: isOverBudget || isLowEfficiency,
    riskType: isOverBudget ? 'overbudget' : isLowEfficiency ? 'lowefficiency' : 'none',
  };
}

export function formatCurrency(amount: number): string {
  const abs = amount < 0 ? -amount : amount;
  return "¥" + abs.toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function getCPIColorClass(cpi: number): string {
  if (cpi >= 1.1) return 'text-green-600';
  if (cpi >= 0.9) return 'text-yellow-600';
  return 'text-red-600';
}

export function getCPILabel(cpi: number): string {
  if (cpi >= 1.1) return '优秀 - 成本控制良好';
  if (cpi >= 0.9) return '正常 - 在合理范围内';
  return '预警 - 需要关注成本';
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
    return sum + (task.estimated_cost || 0);
  }, 0);

  // 计算任务实际成本总和
  const tasksActualCost = tasks.reduce((sum, task) => {
    return sum + (task.actual_cost || 0);
  }, 0);

  // 已分配预算 = 任务预估成本总和
  const allocatedBudget = tasksEstimatedCost;

  // 未分配预算 = 项目总预算 - 已分配预算
  const unallocatedBudget = Math.max(0, totalBudget - allocatedBudget);

  // 预算使用率 = 已分配预算 / 项目总预算 * 100
  const budgetUtilization = totalBudget > 0 ? (allocatedBudget / totalBudget) * 100 : 0;

  // 成本绩效指数 = 预算工作完成价值 / 实际工作成本
  // 这里简化为 预估成本 / 实际成本，> 1 表示成本控制良好，< 1 表示超预算
  const costPerformance = tasksActualCost > 0 ? tasksEstimatedCost / tasksActualCost : 1;

  return {
    totalBudget,
    allocatedBudget,
    unallocatedBudget,
    tasksEstimatedCost,
    tasksActualCost,
    budgetUtilization: Math.round(budgetUtilization * 100) / 100, // 保留2位小数
    costPerformance: Math.round(costPerformance * 100) / 100 // 保留2位小数
  };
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
  return actualCost - estimatedCost;
}
