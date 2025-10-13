'use client';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Edit, MoreHorizontal, Trash2, AlertCircle } from 'lucide-react';
import { ProjectBudget } from '@/types/professional';
import { cn } from '@/lib/utils';

interface BudgetTableProps {
  budgets: ProjectBudget[];
  projects: Array<{ id: string; name: string }>;
  onEdit?: (budget: ProjectBudget) => void;
  onDelete?: (budgetId: string) => void;
}

export function BudgetTable({ budgets, projects, onEdit, onDelete }: BudgetTableProps) {
  const getProjectName = (projectId: string) => {
    const project = projects.find(p => p.id === projectId);
    return project?.name || '未知项目';
  };

  const getStatusColor = (status?: string) => {
    if (!status) return 'secondary';
    const colorMap: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
      draft: 'secondary',
      approved: 'default',
      active: 'default',
      completed: 'outline',
      cancelled: 'destructive',
    };
    return colorMap[status] || 'secondary';
  };

  const getStatusLabel = (status?: string) => {
    const labelMap: Record<string, string> = {
      draft: '草稿',
      approved: '已批准',
      active: '进行中',
      completed: '已完成',
      cancelled: '已取消',
    };
    return labelMap[status || ''] || status || '未知';
  };

  const formatCurrency = (amount: number) => {
    return `¥${amount.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const getDifferencePercent = (planned: number, actual: number) => {
    if (planned === 0) return 0;
    return ((actual - planned) / planned) * 100;
  };

  if (budgets.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center border-2 border-dashed rounded-lg">
        <p className="text-sm text-muted-foreground mb-4">暂无预算数据</p>
        <p className="text-xs text-muted-foreground">点击右上角"新增预算"开始创建</p>
      </div>
    );
  }

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[80px]">编号</TableHead>
            <TableHead>预算名称</TableHead>
            <TableHead className="text-right">计划金额</TableHead>
            <TableHead className="text-right">实际金额</TableHead>
            <TableHead>差异</TableHead>
            <TableHead>状态</TableHead>
            <TableHead className="w-[100px]">操作</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {budgets.map((budget) => {
            const planned = budget.total_budget || budget.planned_value || 0;
            const actual = budget.actual_cost || 0;
            const difference = planned - actual;
            const differencePercent = getDifferencePercent(planned, actual);
            const isOverBudget = difference < 0;
            const showWarning = Math.abs(differencePercent) > 10;

            return (
              <TableRow key={budget.id}>
                <TableCell className="font-mono text-sm">
                  {budget.budget_id || '-'}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">
                      {budget.budget_name || getProjectName(budget.project_id)}
                    </span>
                    {showWarning && (
                      <span title={isOverBudget ? "预算超支警告" : "预算偏差较大"}>
                        <AlertCircle
                          className={cn(
                            "h-4 w-4",
                            isOverBudget ? "text-red-600" : "text-amber-600"
                          )}
                        />
                      </span>
                    )}
                  </div>
                  {budget.description && (
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                      {budget.description}
                    </p>
                  )}
                </TableCell>
                <TableCell className="text-right font-medium">
                  {formatCurrency(planned)}
                </TableCell>
                <TableCell className="text-right font-medium">
                  {formatCurrency(actual)}
                </TableCell>
                <TableCell>
                  <div className="space-y-1">
                    <div className={cn(
                      "text-sm font-semibold",
                      isOverBudget ? "text-red-600" : "text-green-600"
                    )}>
                      {isOverBudget ? '-' : '+'}{formatCurrency(Math.abs(difference))}
                    </div>
                    <div className="w-full bg-secondary rounded-full h-1.5 overflow-hidden">
                      <div
                        className={cn(
                          "h-full transition-all",
                          isOverBudget ? "bg-red-600" : "bg-green-600"
                        )}
                        style={{
                          width: `${Math.min(Math.abs(differencePercent), 100)}%`
                        }}
                      />
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {differencePercent > 0 ? '+' : ''}{differencePercent.toFixed(1)}%
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge
                    variant={getStatusColor(budget.status)}
                    className={cn(
                      "font-medium",
                      (budget.status === 'active' || budget.status === 'approved') && "text-white",
                      budget.status === 'draft' && "text-foreground",
                      budget.status === 'completed' && "text-foreground"
                    )}
                  >
                    {getStatusLabel(budget.status)}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onEdit?.(budget)}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          className="text-destructive"
                          onClick={() => {
                            if (confirm('确定要删除这个预算吗?')) {
                              onDelete?.(budget.id);
                            }
                          }}
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          删除
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
