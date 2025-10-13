/**
 * 预算管理工具函数
 */

import { ProjectBudget } from '@/types/professional';

export interface BudgetRiskAnalysis {
  difference: number;
  differencePercent: number;
  cpi: number;
  isRisk: boolean;
  riskType: 'overbudget' | 'lowefficiency' | 'none';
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
