import { create } from 'zustand';
import { ThreePointEstimate, PERTAnalysis } from '@/types/professional';
import { calculatePERTAnalysis, calculateCombinedPERT } from '@/lib/utils/pertAnalysis';

interface TimeEstimateStore {
  estimates: ThreePointEstimate[];
  isLoading: boolean;
  error: string | null;
  selectedEstimate: ThreePointEstimate | null;

  // Actions
  fetchEstimates: (taskId?: string, subtaskId?: string) => Promise<void>;
  createEstimate: (estimate: Partial<ThreePointEstimate>) => Promise<ThreePointEstimate>;
  updateEstimate: (id: string, estimate: Partial<ThreePointEstimate>) => Promise<void>;
  deleteEstimate: (id: string) => Promise<void>;
  setSelectedEstimate: (estimate: ThreePointEstimate | null) => void;

  // PERT Analysis
  getPERTAnalysis: (taskId: string) => PERTAnalysis | null;
  getTaskEstimates: (taskId: string) => ThreePointEstimate[];
  getCombinedAnalysis: (taskIds: string[]) => any;
  getProjectEstimates: (projectId: string) => ThreePointEstimate[];
}

export const useTimeEstimateStore = create<TimeEstimateStore>((set, get) => ({
  estimates: [],
  isLoading: false,
  error: null,
  selectedEstimate: null,

  fetchEstimates: async (taskId?: string, subtaskId?: string) => {
    set({ isLoading: true, error: null });
    try {
      const params = new URLSearchParams();
      if (taskId && taskId !== 'all') params.append('task_id', taskId);
      if (subtaskId && subtaskId !== 'all') params.append('subtask_id', subtaskId);

      const url = `/api/time-estimates${params.toString() ? `?${params.toString()}` : ''}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error('获取时间估算列表失败');

      const data = await response.json();
      set({ estimates: data, isLoading: false });
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
    }
  },

  createEstimate: async (estimate: Partial<ThreePointEstimate>) => {
    set({ isLoading: true, error: null });
    try {
      const response = await fetch('/api/time-estimates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(estimate),
      });

      if (!response.ok) throw new Error('创建时间估算失败');

      const newEstimate = await response.json();
      set(state => ({
        estimates: [...state.estimates, newEstimate],
        isLoading: false
      }));
      return newEstimate;
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  updateEstimate: async (id: string, estimate: Partial<ThreePointEstimate>) => {
    set({ isLoading: true, error: null });
    try {
      const response = await fetch(`/api/time-estimates?id=${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(estimate),
      });

      if (!response.ok) throw new Error('更新时间估算失败');

      const updatedEstimate = await response.json();
      set(state => ({
        estimates: state.estimates.map(e => e.id === id ? updatedEstimate : e),
        isLoading: false
      }));
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  deleteEstimate: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await fetch(`/api/time-estimates?id=${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error('删除时间估算失败');

      set(state => ({
        estimates: state.estimates.filter(e => e.id !== id),
        isLoading: false
      }));
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  setSelectedEstimate: (estimate: ThreePointEstimate | null) => {
    set({ selectedEstimate: estimate });
  },

  getPERTAnalysis: (taskId: string) => {
    const estimates = get().estimates.filter(e => e.task_id === taskId);
    if (estimates.length === 0) return null;

    // 如果有多个估算，使用最新的一个
    const latestEstimate = estimates.sort((a, b) =>
      new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
    )[0];

    return calculatePERTAnalysis(latestEstimate);
  },

  getTaskEstimates: (taskId: string) => {
    return get().estimates.filter(e => e.task_id === taskId);
  },

  getCombinedAnalysis: (taskIds: string[]) => {
    const estimates = get().estimates.filter(e => taskIds.includes(e.task_id));
    return calculateCombinedPERT(estimates);
  },

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  getProjectEstimates: (projectId: string) => {
    // 这里需要根据项目ID筛选，可能需要通过任务关联
    // 暂时返回所有估算，实际使用时需要根据业务逻辑调整
    return get().estimates;
  },
}));