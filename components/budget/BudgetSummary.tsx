'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DollarSign, AlertTriangle, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';

interface BudgetSummaryProps {
  totalBudget: number;
  totalActual: number;
  riskProjectsCount: number;
  costPerformanceIndex: number;
  onRiskClick?: () => void;
}

export function BudgetSummary({
  totalBudget,
  totalActual,
  riskProjectsCount,
  costPerformanceIndex,
  onRiskClick
}: BudgetSummaryProps) {
  const difference = totalBudget - totalActual;
  const differencePercent = totalBudget > 0 ? (difference / totalBudget) * 100 : 0;
  const isOverBudget = difference < 0;

  // CPI 分三档:优秀(≥1.1)、正常(0.9-1.1)、低效(<0.9)
  const getCPIColor = (cpi: number) => {
    if (cpi >= 1.1) return 'text-green-600';
    if (cpi >= 0.9) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getCPILabel = (cpi: number) => {
    if (cpi >= 1.1) return '优秀 - 成本控制良好';
    if (cpi >= 0.9) return '正常 - 在合理范围内';
    return '预警 - 需要关注成本';
  };

  const formatCurrency = (amount: number) => {
    return `¥${Math.abs(amount).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {/* 预算总额 vs 实际支出 */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">预算 vs 实际</CardTitle>
          <DollarSign className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="space-y-1">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold">{formatCurrency(totalBudget)}</span>
              <span className="text-sm text-muted-foreground">预算</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-semibold text-muted-foreground">
                {formatCurrency(totalActual)}
              </span>
              <span className="text-sm text-muted-foreground">实际</span>
            </div>
            <div className="pt-2 border-t">
              <div className={cn(
                "flex items-center gap-1 text-sm font-medium",
                isOverBudget ? "text-red-600" : "text-green-600"
              )}>
                {isOverBudget ? (
                  <>
                    <TrendingUp className="h-4 w-4" />
                    <span>超支 {formatCurrency(Math.abs(difference))}</span>
                  </>
                ) : (
                  <>
                    <TrendingUp className="h-4 w-4 rotate-180" />
                    <span>节约 {formatCurrency(difference)}</span>
                  </>
                )}
                <span className="text-muted-foreground">({differencePercent.toFixed(1)}%)</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 风险项目数 */}
      <Card
        className={cn(
          "cursor-pointer transition-colors hover:bg-accent",
          riskProjectsCount > 0 && "border-red-200 dark:border-red-900"
        )}
        onClick={onRiskClick}
      >
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">风险项目</CardTitle>
          <AlertTriangle className={cn(
            "h-4 w-4",
            riskProjectsCount > 0 ? "text-red-600" : "text-muted-foreground"
          )} />
        </CardHeader>
        <CardContent>
          <div className="space-y-1">
            <div className="flex items-baseline gap-2">
              <span className={cn(
                "text-2xl font-bold",
                riskProjectsCount > 0 && "text-red-600"
              )}>
                {riskProjectsCount}
              </span>
              <span className="text-sm text-muted-foreground">个项目</span>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              {riskProjectsCount > 0
                ? '点击查看超支/低效项目详情'
                : '所有项目预算健康'}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* 成本绩效指数 CPI */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">成本绩效 (CPI)</CardTitle>
          <TrendingUp className={cn("h-4 w-4", getCPIColor(costPerformanceIndex))} />
        </CardHeader>
        <CardContent>
          <div className="space-y-1">
            <div className="flex items-baseline gap-2">
              <span className={cn("text-2xl font-bold", getCPIColor(costPerformanceIndex))}>
                {costPerformanceIndex.toFixed(2)}
              </span>
            </div>
            <p className={cn("text-xs font-medium", getCPIColor(costPerformanceIndex))}>
              {getCPILabel(costPerformanceIndex)}
            </p>
            <p className="text-xs text-muted-foreground mt-2">
              每花费 ¥1 创造价值 ¥{costPerformanceIndex.toFixed(2)}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
