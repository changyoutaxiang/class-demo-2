import { create } from 'zustand';
import { ProjectBudget, BudgetStatistics, EVMMetrics } from '@/types/professional';

interface BudgetStore {
  budgets: ProjectBudget[];
  isLoading: boolean;
  error: string | null;
  selectedBudget: ProjectBudget | null;

  // Actions
  fetchBudgets: (projectId?: string) => Promise<void>;
  createBudget: (budget: Partial<ProjectBudget>) => Promise<ProjectBudget>;
  updateBudget: (id: string, budget: Partial<ProjectBudget>) => Promise<void>;
  deleteBudget: (id: string) => Promise<void>;
  setSelectedBudget: (budget: ProjectBudget | null) => void;

  // Computed values
  getBudgetStatistics: (projectIdOrIds?: string | string[]) => BudgetStatistics;
  getBudgetsByStatus: (status: string) => ProjectBudget[];
  getEVMMetrics: (projectIdOrIds?: string | string[]) => EVMMetrics;
}

export const useBudgetStore = create<BudgetStore>((set, get) => ({
  budgets: [],
  isLoading: false,
  error: null,
  selectedBudget: null,

  fetchBudgets: async (projectId?: string) => {
    set({ isLoading: true, error: null });
    try {
      const url = projectId && projectId !== 'all'
        ? `/api/budgets?project_id=${projectId}`
        : '/api/budgets';

      const response = await fetch(url);
      if (!response.ok) throw new Error('获取预算列表失败');

      const data = await response.json();
      set({ budgets: data, isLoading: false });
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
    }
  },

  createBudget: async (budget: Partial<ProjectBudget>) => {
    set({ isLoading: true, error: null });
    try {
      const response = await fetch('/api/budgets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(budget),
      });

      if (!response.ok) throw new Error('创建预算失败');

      const newBudget = await response.json();
      set(state => ({
        budgets: [...state.budgets, newBudget],
        isLoading: false
      }));
      return newBudget;
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  updateBudget: async (id: string, budget: Partial<ProjectBudget>) => {
    set({ isLoading: true, error: null });
    try {
      const response = await fetch(`/api/budgets?id=${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(budget),
      });

      if (!response.ok) throw new Error('更新预算失败');

      const updatedBudget = await response.json();
      set(state => ({
        budgets: state.budgets.map(b => b.id === id ? updatedBudget : b),
        isLoading: false
      }));
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  deleteBudget: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await fetch(`/api/budgets?id=${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error('删除预算失败');

      set(state => ({
        budgets: state.budgets.filter(b => b.id !== id),
        isLoading: false
      }));
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  setSelectedBudget: (budget: ProjectBudget | null) => {
    set({ selectedBudget: budget });
  },

  getBudgetStatistics: (projectIdOrIds?: string | string[]) => {
    let budgets = get().budgets;

    if (projectIdOrIds) {
      if (Array.isArray(projectIdOrIds)) {
        // 如果是数组，筛选所有匹配的项目
        budgets = budgets.filter(b => projectIdOrIds.includes(b.project_id));
      } else if (projectIdOrIds !== 'all') {
        // 如果是单个项目ID
        budgets = budgets.filter(b => b.project_id === projectIdOrIds);
      }
    }

    const byStatus: Record<string, number> = {};
    const byCategory: Record<string, number> = {};
    let totalBudget = 0;
    let totalActual = 0;
    let totalEarned = 0;

    budgets.forEach(budget => {
      // 按状态统计
      if (budget.status) {
        byStatus[budget.status] = (byStatus[budget.status] || 0) + 1;
      }

      // 按类别统计
      if (budget.category) {
        byCategory[budget.category] = (byCategory[budget.category] || 0) + 1;
      }

      // 累计金额
      // 兼容两种字段名：total_budget (数据库) 和 planned_value (EVM术语)
      totalBudget += budget.total_budget || budget.planned_value || 0;
      totalActual += budget.actual_cost || 0;
      totalEarned += budget.earned_value || 0;
    });

    // 计算方差
    const costVariance = totalEarned - totalActual; // CV
    const scheduleVariance = totalEarned - totalBudget; // SV

    // 计算绩效指标
    const costPerformanceIndex = totalActual > 0 ? totalEarned / totalActual : 0; // CPI
    const schedulePerformanceIndex = totalBudget > 0 ? totalEarned / totalBudget : 0; // SPI

    return {
      total: budgets.length,
      byStatus,
      byCategory,
      totalBudget,
      totalActual,
      totalEarned,
      costVariance,
      scheduleVariance,
      costPerformanceIndex,
      schedulePerformanceIndex,
    };
  },

  getBudgetsByStatus: (status: string) => {
    return get().budgets.filter(b => b.status === status);
  },

  getEVMMetrics: (projectIdOrIds?: string | string[]) => {
    let budgets = get().budgets;

    if (projectIdOrIds) {
      if (Array.isArray(projectIdOrIds)) {
        // 如果是数组，筛选所有匹配的项目
        budgets = budgets.filter(b => projectIdOrIds.includes(b.project_id));
      } else if (projectIdOrIds !== 'all') {
        // 如果是单个项目ID
        budgets = budgets.filter(b => b.project_id === projectIdOrIds);
      }
    }

    let plannedValue = 0;
    let earnedValue = 0;
    let actualCost = 0;

    budgets.forEach(budget => {
      // 兼容两种字段名：total_budget (数据库) 和 planned_value (EVM术语)
      plannedValue += budget.total_budget || budget.planned_value || 0;
      earnedValue += budget.earned_value || 0;
      actualCost += budget.actual_cost || 0;
    });

    // EVM核心指标
    const costVariance = earnedValue - actualCost; // CV
    const scheduleVariance = earnedValue - plannedValue; // SV
    const costPerformanceIndex = actualCost > 0 ? earnedValue / actualCost : 0; // CPI
    const schedulePerformanceIndex = plannedValue > 0 ? earnedValue / plannedValue : 0; // SPI

    // 预测指标
    const budgetAtCompletion = plannedValue; // BAC
    const estimateAtCompletion = costPerformanceIndex > 0 ? budgetAtCompletion / costPerformanceIndex : 0; // EAC
    const estimateToComplete = estimateAtCompletion - actualCost; // ETC
    const varianceAtCompletion = budgetAtCompletion - estimateAtCompletion; // VAC

    return {
      plannedValue,
      earnedValue,
      actualCost,
      costVariance,
      scheduleVariance,
      costPerformanceIndex,
      schedulePerformanceIndex,
      budgetAtCompletion,
      estimateAtCompletion,
      estimateToComplete,
      varianceAtCompletion,
    };
  },
}));