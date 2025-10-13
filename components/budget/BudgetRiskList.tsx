'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { ProjectBudget } from '@/types/professional';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { zhCN } from 'date-fns/locale';

interface BudgetRiskListProps {
  budgets: ProjectBudget[];
  projects: Array<{ id: string; name: string }>;
  onMarkFollowedUp?: (budgetId: string) => void;
  onViewDetails?: (budgetId: string) => void;
}

export function BudgetRiskList({
  budgets,
  projects,
  onMarkFollowedUp,
  onViewDetails
}: BudgetRiskListProps) {
  // 计算风险项目:超支(差异<0)或低效(CPI<0.9)
  const riskBudgets = budgets
    .map(budget => {
      const planned = budget.total_budget || budget.planned_value || 0;
      const actual = budget.actual_cost || 0;
      const earned = budget.earned_value || 0;
      const difference = planned - actual;
      const cpi = actual > 0 ? earned / actual : 0;
      const isOverBudget = difference < 0;
      const isLowEfficiency = cpi < 0.9 && cpi > 0;

      return {
        ...budget,
        difference,
        cpi,
        isRisk: isOverBudget || isLowEfficiency,
        riskType: isOverBudget ? 'overbudget' : isLowEfficiency ? 'lowefficiency' : 'none'
      };
    })
    .filter(b => b.isRisk)
    .sort((a, b) => a.difference - b.difference) // 差异最大的排在前面
    .slice(0, 5); // 只显示 Top 5

  const getProjectName = (projectId: string) => {
    const project = projects.find(p => p.id === projectId);
    return project?.name || '未知项目';
  };

  const formatCurrency = (amount: number) => {
    return `¥${Math.abs(amount).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatDate = (date?: string | Date | null) => {
    if (!date) return '未知';
    try {
      return format(new Date(date), 'MM-dd HH:mm', { locale: zhCN });
    } catch {
      return '未知';
    }
  };

  if (riskBudgets.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-green-600" />
            风险聚焦
          </CardTitle>
          <CardDescription>当前所有项目预算健康</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <CheckCircle2 className="h-12 w-12 text-green-600 mb-3" />
            <p className="text-sm text-muted-foreground">暂无超支或低效项目</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-amber-200 dark:border-amber-900">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-amber-600" />
          风险聚焦
        </CardTitle>
        <CardDescription>Top {riskBudgets.length} 差异最大的项目</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {riskBudgets.map((budget) => (
            <div
              key={budget.id}
              className={cn(
                "flex items-center justify-between p-3 rounded-lg border transition-colors",
                "hover:bg-accent cursor-pointer",
                budget.riskType === 'overbudget'
                  ? "border-red-200 dark:border-red-900 bg-red-50/50 dark:bg-red-950/20"
                  : "border-amber-200 dark:border-amber-900 bg-amber-50/50 dark:bg-amber-950/20"
              )}
              onClick={() => onViewDetails?.(budget.id)}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h4 className="font-medium truncate">
                    {getProjectName(budget.project_id)}
                  </h4>
                  <Badge variant={budget.riskType === 'overbudget' ? 'destructive' : 'secondary'}>
                    {budget.riskType === 'overbudget' ? '超支' : '低效'}
                  </Badge>
                </div>
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span className={cn(
                    "font-semibold",
                    budget.difference < 0 ? "text-red-600" : "text-amber-600"
                  )}>
                    差异: {budget.difference < 0 ? '-' : '+'}{formatCurrency(budget.difference)}
                  </span>
                  {budget.cpi > 0 && (
                    <span>CPI: {budget.cpi.toFixed(2)}</span>
                  )}
                  <span>更新: {formatDate(budget.updated_at)}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 ml-4">
                {budget.description?.includes('已跟进') ? (
                  <Badge variant="outline" className="text-green-600 border-green-600">
                    已跟进
                  </Badge>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      onMarkFollowedUp?.(budget.id);
                    }}
                  >
                    标记跟进
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
