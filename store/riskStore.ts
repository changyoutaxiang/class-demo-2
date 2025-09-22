import { create } from 'zustand';
import { ProjectRisk, RiskStatistics } from '@/types/professional';

interface RiskStore {
  risks: ProjectRisk[];
  isLoading: boolean;
  error: string | null;
  selectedRisk: ProjectRisk | null;

  // Actions
  fetchRisks: (projectId?: string) => Promise<void>;
  createRisk: (risk: Partial<ProjectRisk>) => Promise<ProjectRisk>;
  updateRisk: (id: string, risk: Partial<ProjectRisk>) => Promise<void>;
  deleteRisk: (id: string) => Promise<void>;
  setSelectedRisk: (risk: ProjectRisk | null) => void;

  // Computed values
  getRiskStatistics: (projectId?: string) => RiskStatistics;
  getRisksByCategory: (category: string) => ProjectRisk[];
  getRiskMatrix: () => Array<Array<ProjectRisk[]>>;
}

export const useRiskStore = create<RiskStore>((set, get) => ({
  risks: [],
  isLoading: false,
  error: null,
  selectedRisk: null,

  fetchRisks: async (projectId?: string) => {
    set({ isLoading: true, error: null });
    try {
      const url = projectId
        ? `/api/risks?project_id=${projectId}`
        : '/api/risks';

      const response = await fetch(url);
      if (!response.ok) throw new Error('获取风险列表失败');

      const data = await response.json();
      set({ risks: data, isLoading: false });
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
    }
  },

  createRisk: async (risk: Partial<ProjectRisk>) => {
    set({ isLoading: true, error: null });
    try {
      const response = await fetch('/api/risks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(risk),
      });

      if (!response.ok) throw new Error('创建风险失败');

      const newRisk = await response.json();
      set(state => ({
        risks: [...state.risks, newRisk],
        isLoading: false
      }));
      return newRisk;
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  updateRisk: async (id: string, risk: Partial<ProjectRisk>) => {
    set({ isLoading: true, error: null });
    try {
      const response = await fetch(`/api/risks?id=${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(risk),
      });

      if (!response.ok) throw new Error('更新风险失败');

      const updatedRisk = await response.json();
      set(state => ({
        risks: state.risks.map(r => r.id === id ? updatedRisk : r),
        isLoading: false
      }));
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  deleteRisk: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await fetch(`/api/risks?id=${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error('删除风险失败');

      set(state => ({
        risks: state.risks.filter(r => r.id !== id),
        isLoading: false
      }));
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  setSelectedRisk: (risk: ProjectRisk | null) => {
    set({ selectedRisk: risk });
  },

  getRiskStatistics: (projectId?: string) => {
    const risks = projectId
      ? get().risks.filter(r => r.project_id === projectId)
      : get().risks;

    const byCategory: Record<string, number> = {};
    const byStatus: Record<string, number> = {};
    let totalScore = 0;
    let highestRisk: ProjectRisk | undefined;
    let highestScore = 0;

    risks.forEach(risk => {
      // 按类别统计
      if (risk.category) {
        byCategory[risk.category] = (byCategory[risk.category] || 0) + 1;
      }

      // 按状态统计
      byStatus[risk.status] = (byStatus[risk.status] || 0) + 1;

      // 计算风险分数
      const score = risk.risk_score || 0;
      totalScore += score;

      if (score > highestScore) {
        highestScore = score;
        highestRisk = risk;
      }
    });

    // 按风险等级统计
    const byLevel = {
      low: risks.filter(r => (r.risk_score || 0) <= 5).length,
      medium: risks.filter(r => (r.risk_score || 0) > 5 && (r.risk_score || 0) <= 10).length,
      high: risks.filter(r => (r.risk_score || 0) > 10 && (r.risk_score || 0) <= 15).length,
      critical: risks.filter(r => (r.risk_score || 0) > 15).length,
    };

    return {
      total: risks.length,
      byCategory,
      byStatus,
      byLevel,
      averageScore: risks.length > 0 ? totalScore / risks.length : 0,
      highestRisk,
    };
  },

  getRisksByCategory: (category: string) => {
    return get().risks.filter(r => r.category === category);
  },

  getRiskMatrix: () => {
    // 创建5x5矩阵
    const matrix: Array<Array<ProjectRisk[]>> = [];
    for (let i = 0; i < 5; i++) {
      matrix[i] = [];
      for (let j = 0; j < 5; j++) {
        matrix[i][j] = [];
      }
    }

    // 将风险放入对应的矩阵单元格
    get().risks.forEach(risk => {
      if (risk.probability && risk.impact) {
        // 矩阵索引从0开始，概率和影响从1开始
        const row = 5 - risk.impact;  // 影响越大，越靠上
        const col = risk.probability - 1;  // 概率越大，越靠右
        matrix[row][col].push(risk);
      }
    });

    return matrix;
  },
}));