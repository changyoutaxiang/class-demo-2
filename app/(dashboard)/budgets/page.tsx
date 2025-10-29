'use client';

import React, { useEffect, useState, Suspense } from 'react';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { useBudgetStore } from '@/store/budgetStore';
import { useProjectStore } from '@/store/project-store';
import { getProjectGroups } from '@/lib/services/projects';
import { BudgetSummary } from '@/components/budget/BudgetSummary';
import { BudgetRiskList } from '@/components/budget/BudgetRiskList';
import { BudgetTable } from '@/components/budget/BudgetTable';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { DollarSign, Plus, RefreshCw } from 'lucide-react';

// ✅ 性能优化：只懒加载 Modal 组件（用户可能不打开，约 15KB）
const BudgetDrawer = dynamic(
  () => import('@/components/budget/BudgetDrawer').then(mod => ({ default: mod.BudgetDrawer })),
  { loading: () => null, ssr: false }
);
import { ProjectBudget } from '@/types/professional';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import { cn } from '@/lib/utils';

// 状态过滤选项
const STATUS_FILTERS = [
  { value: 'all', label: '全部', variant: 'outline' as const },
  { value: 'risk', label: '风险项目', variant: 'destructive' as const },
  { value: 'normal', label: '正常项目', variant: 'secondary' as const },
];

interface BudgetsContentProps {
  projectId: string | null;
}

function BudgetsContent({ projectId }: BudgetsContentProps) {
  const {
    budgets,
    fetchBudgets,
    createBudget,
    updateBudget,
    deleteBudget,
    getBudgetStatistics,
    isLoading
  } = useBudgetStore();

  const { projects, fetchProjects } = useProjectStore();

  const [selectedProject, setSelectedProject] = useState<string>(projectId || 'all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [projectGroups, setProjectGroups] = useState<Array<{ id: string; name: string }>>([]);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<ProjectBudget | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);

  // 初始化数据
  useEffect(() => {
    fetchProjects();
    getProjectGroups().then(setProjectGroups);

    if (projectId) {
      fetchBudgets(projectId);
    } else {
      fetchBudgets();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 项目选择变化时重新获取预算
  useEffect(() => {
    if (selectedProject && selectedProject !== 'all') {
      if (selectedProject.startsWith('group_')) {
        fetchBudgets();
      } else {
        fetchBudgets(selectedProject);
      }
    } else {
      fetchBudgets();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProject]);

  // 获取筛选后的预算列表
  const getFilteredBudgets = () => {
    let filtered = budgets;

    // 按项目/项目组筛选
    if (selectedProject !== 'all') {
      if (selectedProject.startsWith('group_')) {
        const groupId = selectedProject.replace('group_', '');
        const groupProjects = projects.filter(p => p.project_group_id === groupId);
        const projectIds = groupProjects.map(p => p.id);
        filtered = filtered.filter(b => projectIds.includes(b.project_id));
      } else {
        filtered = filtered.filter(b => b.project_id === selectedProject);
      }
    }

    // 按状态筛选
    if (statusFilter === 'risk') {
      filtered = filtered.filter(budget => {
        const planned = budget.total_budget || budget.planned_value || 0;
        const actual = budget.actual_cost || 0;
        const earned = budget.earned_value || 0;
        const difference = planned - actual;
        const cpi = actual > 0 ? earned / actual : 0;
        return difference < 0 || (cpi < 0.9 && cpi > 0);
      });
    } else if (statusFilter === 'normal') {
      filtered = filtered.filter(budget => {
        const planned = budget.total_budget || budget.planned_value || 0;
        const actual = budget.actual_cost || 0;
        const earned = budget.earned_value || 0;
        const difference = planned - actual;
        const cpi = actual > 0 ? earned / actual : 0;
        return difference >= 0 && (cpi >= 0.9 || cpi === 0);
      });
    }

    return filtered;
  };

  const filteredBudgets = getFilteredBudgets();

  // 计算统计数据
  const stats = (() => {
    if (selectedProject === 'all') {
      return getBudgetStatistics();
    } else if (selectedProject.startsWith('group_')) {
      const groupId = selectedProject.replace('group_', '');
      const groupProjects = projects.filter(p => p.project_group_id === groupId);
      const projectIds = groupProjects.map(p => p.id);
      return getBudgetStatistics(projectIds);
    } else {
      return getBudgetStatistics(selectedProject);
    }
  })();

  // 计算风险项目数量
  const riskProjectsCount = budgets.filter(budget => {
    const planned = budget.total_budget || budget.planned_value || 0;
    const actual = budget.actual_cost || 0;
    const earned = budget.earned_value || 0;
    const difference = planned - actual;
    const cpi = actual > 0 ? earned / actual : 0;
    return difference < 0 || (cpi < 0.9 && cpi > 0);
  }).length;

  // 同步预算
  const handleSyncBudgets = async () => {
    setIsSyncing(true);
    try {
      const response = await fetch('/api/budgets/sync', {
        method: 'POST',
      });

      if (!response.ok) {
        throw new Error('同步失败');
      }

      const result = await response.json();
      setLastSyncTime(new Date());

      if (result.synced > 0 || result.updated > 0) {
        toast.success(`同步成功!新增 ${result.synced} 条,更新 ${result.updated} 条预算记录`);
        await fetchBudgets(selectedProject !== 'all' ? selectedProject : undefined);
      } else {
        toast.info('所有项目预算已是最新状态');
      }
    } catch (error) {
      console.error('同步预算失败:', error);
      toast.error('同步预算失败');
    } finally {
      setIsSyncing(false);
    }
  };

  // 创建/更新预算
  const handleSubmitBudget = async (data: Partial<ProjectBudget>) => {
    try {
      if (editingBudget) {
        await updateBudget(editingBudget.id, data);
        toast.success('预算更新成功');
      } else {
        if (!selectedProject || selectedProject === 'all' || selectedProject.startsWith('group_')) {
          toast.error('请先选择具体项目');
          return;
        }
        await createBudget({ ...data, project_id: selectedProject });
        toast.success('预算创建成功');
      }
      setIsDrawerOpen(false);
      setEditingBudget(null);
    } catch (error) {
      console.error('操作失败:', error);
      toast.error(editingBudget ? '更新预算失败' : '创建预算失败');
    }
  };

  // 删除预算
  const handleDeleteBudget = async (id: string) => {
    try {
      await deleteBudget(id);
      toast.success('预算删除成功');
    } catch (error) {
      console.error('删除失败:', error);
      toast.error('删除预算失败');
    }
  };

  // 标记跟进
  const handleMarkFollowedUp = async (budgetId: string) => {
    const budget = budgets.find(b => b.id === budgetId);
    if (!budget) return;

    try {
      const newDescription = budget.description
        ? `${budget.description}\n[${format(new Date(), 'yyyy-MM-dd HH:mm')}] 已跟进`
        : `[${format(new Date(), 'yyyy-MM-dd HH:mm')}] 已跟进`;

      await updateBudget(budgetId, { description: newDescription });
      toast.success('已标记为跟进');
    } catch (error) {
      console.error('标记失败:', error);
      toast.error('标记失败');
    }
  };

  // 打开编辑抽屉
  const handleEditBudget = (budget: ProjectBudget) => {
    setEditingBudget(budget);
    setIsDrawerOpen(true);
  };

  // 打开新增抽屉
  const handleNewBudget = () => {
    setEditingBudget(null);
    setIsDrawerOpen(true);
  };

  // 风险卡片点击,切换到风险筛选
  const handleRiskCardClick = () => {
    setStatusFilter('risk');
  };

  return (
    <div className="container mx-auto p-6 space-y-6 min-h-screen bg-background">
      {/* 顶部工具栏 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <DollarSign className="h-8 w-8 text-primary" />
          <div>
            <h1 className="text-3xl font-bold">成本管理</h1>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>预算管理和成本控制</span>
              {lastSyncTime && (
                <>
                  <span>•</span>
                  <span>
                    最近同步: {format(lastSyncTime, 'MM-dd HH:mm', { locale: zhCN })}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={handleSyncBudgets}
            disabled={isSyncing}
            title="将项目预算同步为计划价值(PV)"
            className="text-foreground"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? '同步中...' : '同步预算'}
          </Button>
          <Button onClick={handleNewBudget} className="bg-primary text-white hover:bg-primary/90">
            <Plus className="h-4 w-4 mr-2" />
            新增预算
          </Button>
        </div>
      </div>

      {/* 筛选工具栏 */}
      <div className="flex items-center gap-4">
        <Select value={selectedProject} onValueChange={setSelectedProject}>
          <SelectTrigger className="w-[280px]">
            <SelectValue placeholder="选择项目或项目组" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">所有项目</SelectItem>
            {projectGroups.length > 0 && (
              <>
                <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
                  项目组
                </div>
                {projectGroups.map(group => (
                  <SelectItem key={`group_${group.id}`} value={`group_${group.id}`}>
                    📁 {group.name}
                  </SelectItem>
                ))}
              </>
            )}
            {projectGroups.map(group => {
              const groupProjects = projects.filter(p => p.project_group_id === group.id);
              if (groupProjects.length === 0) return null;
              return (
                <div key={group.id}>
                  <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground mt-2">
                    {group.name}
                  </div>
                  {groupProjects.map(project => (
                    <SelectItem key={project.id} value={project.id} className="pl-8">
                      {project.name}
                    </SelectItem>
                  ))}
                </div>
              );
            })}
          </SelectContent>
        </Select>

        <div className="flex items-center gap-2">
          {STATUS_FILTERS.map(filter => (
            <Badge
              key={filter.value}
              variant={statusFilter === filter.value ? filter.variant : 'outline'}
              className={cn(
                "cursor-pointer hover:opacity-80",
                statusFilter !== filter.value && "text-foreground bg-background hover:bg-muted/50"
              )}
              onClick={() => setStatusFilter(filter.value)}
            >
              {filter.label}
            </Badge>
          ))}
        </div>
      </div>

      {/* 核心指标区 */}
      <BudgetSummary
        totalBudget={stats.totalBudget}
        totalActual={stats.totalActual}
        riskProjectsCount={riskProjectsCount}
        costPerformanceIndex={stats.costPerformanceIndex}
        onRiskClick={handleRiskCardClick}
      />

      {/* 风险聚焦区 */}
      <BudgetRiskList
        budgets={budgets}
        projects={projects.map(p => ({ id: p.id, name: p.name }))}
        onMarkFollowedUp={handleMarkFollowedUp}
        onViewDetails={(budgetId) => {
          const budget = budgets.find(b => b.id === budgetId);
          if (budget) handleEditBudget(budget);
        }}
      />

      {/* 预算明细表 */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">
            预算明细
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              ({filteredBudgets.length} 条)
            </span>
          </h2>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <BudgetTable
            budgets={filteredBudgets}
            projects={projects.map(p => ({ id: p.id, name: p.name }))}
            onEdit={handleEditBudget}
            onDelete={handleDeleteBudget}
          />
        )}
      </div>

      {/* 抽屉表单 */}
      <BudgetDrawer
        open={isDrawerOpen}
        onOpenChange={setIsDrawerOpen}
        budget={editingBudget}
        projectId={selectedProject !== 'all' && !selectedProject.startsWith('group_') ? selectedProject : undefined}
        onSubmit={handleSubmitBudget}
        isLoading={isLoading}
      />
    </div>
  );
}

// 使用 useSearchParams 的包装组件
function BudgetsPageWrapper() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get('project_id');
  return <BudgetsContent projectId={projectId} />;
}

// 主页面组件
export default function BudgetsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center h-screen">
          <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <BudgetsPageWrapper />
    </Suspense>
  );
}
