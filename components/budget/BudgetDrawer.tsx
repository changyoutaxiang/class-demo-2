'use client';

import { useState, useEffect } from 'react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/lazy-sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ProjectBudget } from '@/types/professional';
import { Loader2 } from 'lucide-react';

interface BudgetDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  budget: ProjectBudget | null;
  projectId?: string;
  onSubmit: (data: Partial<ProjectBudget>) => Promise<void>;
  isLoading?: boolean;
}

export function BudgetDrawer({
  open,
  onOpenChange,
  budget,
  projectId,
  onSubmit,
  isLoading = false
}: BudgetDrawerProps) {
  const [formData, setFormData] = useState<Partial<ProjectBudget>>({
    budget_name: '',
    total_budget: 0,
    actual_cost: 0,
    currency: 'CNY',
    status: 'draft',
    description: '',
  });

  useEffect(() => {
    if (budget) {
      setFormData({
        budget_name: budget.budget_name || '',
        total_budget: budget.total_budget || 0,
        actual_cost: budget.actual_cost || 0,
        currency: budget.currency || 'CNY',
        status: budget.status || 'draft',
        description: budget.description || '',
      });
    } else {
      setFormData({
        budget_name: '',
        total_budget: 0,
        actual_cost: 0,
        currency: 'CNY',
        status: 'draft',
        description: '',
      });
    }
  }, [budget, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit({
      ...formData,
      project_id: budget?.project_id || projectId,
    });
  };

  const isEditMode = !!budget;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{isEditMode ? '编辑预算' : '新增预算'}</SheetTitle>
          <SheetDescription>
            {isEditMode ? '修改预算信息并保存更改' : '填写以下信息创建新预算'}
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="space-y-6 mt-6">
          {/* 基础信息 */}
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="budget_name">预算名称</Label>
              <Input
                id="budget_name"
                value={formData.budget_name}
                onChange={(e) => setFormData({ ...formData, budget_name: e.target.value })}
                placeholder="例如:Q1开发预算"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="status">状态</Label>
              <Select
                value={formData.status}
                onValueChange={(value) => setFormData({ ...formData, status: value })}
              >
                <SelectTrigger id="status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">草稿</SelectItem>
                  <SelectItem value="approved">已批准</SelectItem>
                  <SelectItem value="active">进行中</SelectItem>
                  <SelectItem value="completed">已完成</SelectItem>
                  <SelectItem value="cancelled">已取消</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* 金额信息 */}
          <div className="space-y-4 pt-4 border-t">
            <h3 className="text-sm font-semibold">金额信息</h3>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="total_budget">
                  计划金额 (¥)
                  <span className="text-xs text-muted-foreground ml-1">*必填</span>
                </Label>
                <Input
                  id="total_budget"
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.total_budget}
                  onChange={(e) => setFormData({ ...formData, total_budget: parseFloat(e.target.value) || 0 })}
                  placeholder="0.00"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="actual_cost">实际金额 (¥)</Label>
                <Input
                  id="actual_cost"
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.actual_cost}
                  onChange={(e) => setFormData({ ...formData, actual_cost: parseFloat(e.target.value) || 0 })}
                  placeholder="0.00"
                />
              </div>
            </div>

            {/* 差异提示 */}
            {(formData.total_budget ?? 0) > 0 && (
              <div className="text-sm">
                <span className="text-muted-foreground">当前差异: </span>
                <span className={
                  (formData.actual_cost ?? 0) > (formData.total_budget ?? 0)
                    ? "text-red-600 font-semibold"
                    : "text-green-600 font-semibold"
                }>
                  {(formData.actual_cost ?? 0) > (formData.total_budget ?? 0) ? '超支' : '节约'}{' '}
                  ¥{Math.abs((formData.total_budget ?? 0) - (formData.actual_cost ?? 0)).toFixed(2)}
                </span>
              </div>
            )}
          </div>

          {/* 备注 */}
          <div className="space-y-4 pt-4 border-t">
            <h3 className="text-sm font-semibold">备注信息</h3>

            <div className="space-y-2">
              <Label htmlFor="description">备注</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="添加备注信息..."
                rows={4}
              />
              <p className="text-xs text-muted-foreground">
                可以记录预算调整原因、跟进情况等信息
              </p>
            </div>
          </div>

          {/* 操作按钮 */}
          <div className="flex gap-3 pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isLoading}
              className="flex-1"
            >
              取消
            </Button>
            <Button
              type="submit"
              disabled={isLoading}
              className="flex-1"
            >
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isEditMode ? '保存更改' : '创建预算'}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
