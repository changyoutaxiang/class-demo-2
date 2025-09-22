import { create } from 'zustand';
import { ScheduleAlert } from '@/types/professional';

interface AlertStore {
  alerts: ScheduleAlert[];
  isLoading: boolean;
  error: string | null;

  // Actions
  fetchAlerts: (projectId?: string, severity?: string, active?: boolean) => Promise<void>;
  createAlert: (alert: Partial<ScheduleAlert>) => Promise<ScheduleAlert>;
  updateAlert: (id: string, alert: Partial<ScheduleAlert>) => Promise<void>;
  resolveAlert: (id: string) => Promise<void>;
  deleteAlert: (id: string) => Promise<void>;
  performAutoCheck: (projectId: string) => Promise<any>;

  // Computed values
  getActiveAlerts: () => ScheduleAlert[];
  getAlertsByProject: (projectId: string) => ScheduleAlert[];
  getAlertsBySeverity: (severity: string) => ScheduleAlert[];
  getCriticalAlerts: () => ScheduleAlert[];
  getAlertStatistics: () => {
    total: number;
    active: number;
    bySeverity: Record<string, number>;
    byType: Record<string, number>;
  };
}

export const useAlertStore = create<AlertStore>((set, get) => ({
  alerts: [],
  isLoading: false,
  error: null,

  fetchAlerts: async (projectId?: string, severity?: string, active?: boolean) => {
    set({ isLoading: true, error: null });
    try {
      const params = new URLSearchParams();
      if (projectId && projectId !== 'all') params.append('project_id', projectId);
      if (severity && severity !== 'all') params.append('severity', severity);
      if (active !== undefined) params.append('active', active.toString());

      const url = `/api/schedule-alerts${params.toString() ? `?${params.toString()}` : ''}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error('获取预警列表失败');

      const data = await response.json();
      set({ alerts: data, isLoading: false });
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
    }
  },

  createAlert: async (alert: Partial<ScheduleAlert>) => {
    set({ isLoading: true, error: null });
    try {
      const response = await fetch('/api/schedule-alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(alert),
      });

      if (!response.ok) throw new Error('创建预警失败');

      const newAlert = await response.json();
      set(state => ({
        alerts: [...state.alerts, newAlert],
        isLoading: false
      }));
      return newAlert;
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  updateAlert: async (id: string, alert: Partial<ScheduleAlert>) => {
    set({ isLoading: true, error: null });
    try {
      const response = await fetch(`/api/schedule-alerts?id=${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(alert),
      });

      if (!response.ok) throw new Error('更新预警失败');

      const updatedAlert = await response.json();
      set(state => ({
        alerts: state.alerts.map(a => a.id === id ? updatedAlert : a),
        isLoading: false
      }));
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  resolveAlert: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await fetch(`/api/schedule-alerts?id=${id}&action=resolve`, {
        method: 'PUT',
      });

      if (!response.ok) throw new Error('解决预警失败');

      const updatedAlert = await response.json();
      set(state => ({
        alerts: state.alerts.map(a => a.id === id ? updatedAlert : a),
        isLoading: false
      }));
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  deleteAlert: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await fetch(`/api/schedule-alerts?id=${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error('删除预警失败');

      set(state => ({
        alerts: state.alerts.filter(a => a.id !== id),
        isLoading: false
      }));
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  performAutoCheck: async (projectId: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await fetch('/api/schedule-alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'auto_check',
          project_id: projectId
        }),
      });

      if (!response.ok) throw new Error('自动检查失败');

      const result = await response.json();

      // 刷新预警列表
      await get().fetchAlerts();

      set({ isLoading: false });
      return result;
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  getActiveAlerts: () => {
    return get().alerts.filter(alert => alert.is_active);
  },

  getAlertsByProject: (projectId: string) => {
    return get().alerts.filter(alert => alert.project_id === projectId);
  },

  getAlertsBySeverity: (severity: string) => {
    return get().alerts.filter(alert => alert.severity === severity);
  },

  getCriticalAlerts: () => {
    return get().alerts.filter(alert =>
      alert.is_active && (alert.severity === 'critical' || alert.severity === 'high')
    );
  },

  getAlertStatistics: () => {
    const alerts = get().alerts;
    const active = alerts.filter(a => a.is_active);

    const bySeverity: Record<string, number> = {};
    const byType: Record<string, number> = {};

    alerts.forEach(alert => {
      bySeverity[alert.severity] = (bySeverity[alert.severity] || 0) + 1;
      byType[alert.rule_type] = (byType[alert.rule_type] || 0) + 1;
    });

    return {
      total: alerts.length,
      active: active.length,
      bySeverity,
      byType
    };
  },
}));