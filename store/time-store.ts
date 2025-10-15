import { create } from 'zustand';
import { supabase } from '@/lib/supabase/client';

interface TimeEntry {
  id: string;
  task_id: string | null;
  project_id?: string | null;
  subtask_id?: string | null;
  start_time: string;
  end_time?: string | null;
  duration_minutes?: number | null;
  description?: string | null;
  created_at: string | null;
}

interface ActiveTimer {
  taskId: string;
  startTime: Date;
  elapsedSeconds: number;
  isPaused: boolean;
  pausedAt?: Date;
  totalPausedSeconds: number;
}

interface TimeStats {
  today: number;
  thisWeek: number;
  thisMonth: number;
  total: number;
  byTask: Record<string, number>;
  byProject: Record<string, number>;
  byDate: Record<string, number>;
}

interface PomodoroSettings {
  workDuration: number; // minutes
  shortBreak: number; // minutes
  longBreak: number; // minutes
  sessionsUntilLongBreak: number;
  autoStartBreaks: boolean;
  autoStartPomodoros: boolean;
  notificationSound: boolean;
}

interface TimeStore {
  // Time Entries
  timeEntries: TimeEntry[];
  loading: boolean;
  error: string | null;

  // Active Timer
  activeTimer: ActiveTimer | null;
  timerInterval: NodeJS.Timeout | null;

  // Pomodoro
  pomodoroActive: boolean;
  pomodoroSession: {
    type: 'work' | 'shortBreak' | 'longBreak';
    sessionsCompleted: number;
    timeRemaining: number; // seconds
  } | null;
  pomodoroSettings: PomodoroSettings;

  // Statistics
  timeStats: TimeStats | null;

  // Actions - Time Entries
  fetchTimeEntries: (taskId?: string, dateRange?: { start: Date; end: Date }) => Promise<void>;
  createTimeEntry: (entry: Partial<TimeEntry>) => Promise<TimeEntry | null>;
  updateTimeEntry: (id: string, updates: Partial<TimeEntry>) => Promise<void>;
  deleteTimeEntry: (id: string) => Promise<void>;

  // Actions - Timer
  startTimer: (taskId: string) => void;
  pauseTimer: () => void;
  resumeTimer: () => void;
  stopTimer: () => Promise<TimeEntry | null>;
  resetTimer: () => void;
  tick: () => void;

  // Actions - Pomodoro
  startPomodoro: (taskId?: string) => void;
  pausePomodoro: () => void;
  resumePomodoro: () => void;
  stopPomodoro: () => void;
  nextPomodoroSession: () => void;
  updatePomodoroSettings: (settings: Partial<PomodoroSettings>) => void;

  // Actions - Statistics
  fetchTimeStats: (projectId?: string, dateRange?: { start: Date; end: Date }) => Promise<void>;
  calculateDailyStats: (date: Date) => Promise<number>;
  getProductiveHours: () => { hour: number; minutes: number }[];

  // Helper Methods
  formatTime: (seconds: number) => string;
  getTotalTimeForTask: (taskId: string) => number;
  getTotalTimeForProject: (projectId: string) => number;
  exportTimesheet: (format: 'csv' | 'json', dateRange?: { start: Date; end: Date }) => string;
}

export const useTimeStore = create<TimeStore>((set, get) => ({
  // Initial State
  timeEntries: [],
  loading: false,
  error: null,
  activeTimer: null,
  timerInterval: null,
  pomodoroActive: false,
  pomodoroSession: null,
  pomodoroSettings: {
    workDuration: 25,
    shortBreak: 5,
    longBreak: 15,
    sessionsUntilLongBreak: 4,
    autoStartBreaks: true,
    autoStartPomodoros: false,
    notificationSound: true,
  },
  timeStats: null,

  // Time Entry Actions
  fetchTimeEntries: async (taskId, dateRange) => {
    set({ loading: true, error: null });
    try {
      let query = (supabase
        .from('time_entries') as any)
        .select('*')
        .order('created_at', { ascending: false });

      if (taskId) {
        query = query.eq('task_id', taskId);
      }

      if (dateRange) {
        query = query
          .gte('start_time', dateRange.start.toISOString())
          .lte('start_time', dateRange.end.toISOString());
      }

      const { data, error } = await query;

      if (error) throw error;
      set({ timeEntries: data || [], loading: false });
    } catch (error: unknown) {
      const errorMessage = error && typeof error === 'object' && 'message' in error
        ? String(error.message)
        : 'Unknown error';
      set({ error: errorMessage, loading: false });
    }
  },

  createTimeEntry: async (entry) => {
    set({ loading: true, error: null });
    try {
      const { data, error } = await (supabase
        .from('time_entries') as any)
        .insert(entry as any)
        .select()
        .single();

      if (error) throw error;

      set((state) => ({
        timeEntries: [data, ...state.timeEntries],
        loading: false,
      }));

      return data;
    } catch (error: unknown) {
      const errorMessage = error && typeof error === 'object' && 'message' in error
        ? String(error.message)
        : 'Unknown error';
      set({ error: errorMessage, loading: false });
      return null;
    }
  },

  updateTimeEntry: async (id, updates) => {
    set({ loading: true, error: null });
    try {
      const { data, error } = await (supabase
        .from('time_entries') as any)
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;

      set((state) => ({
        timeEntries: state.timeEntries.map((e) => (e.id === id ? data : e)),
        loading: false,
      }));
    } catch (error: unknown) {
      const errorMessage = error && typeof error === 'object' && 'message' in error
        ? String(error.message)
        : 'Unknown error';
      set({ error: errorMessage, loading: false });
    }
  },

  deleteTimeEntry: async (id) => {
    set({ loading: true, error: null });
    try {
      const { error } = await (supabase
        .from('time_entries') as any)
        .delete()
        .eq('id', id);

      if (error) throw error;

      set((state) => ({
        timeEntries: state.timeEntries.filter((e) => e.id !== id),
        loading: false,
      }));
    } catch (error: unknown) {
      const errorMessage = error && typeof error === 'object' && 'message' in error
        ? String(error.message)
        : 'Unknown error';
      set({ error: errorMessage, loading: false });
    }
  },

  // Timer Actions
  startTimer: (taskId) => {
    const { timerInterval } = get();
    if (timerInterval) {
      clearInterval(timerInterval);
    }

    const timer: ActiveTimer = {
      taskId,
      startTime: new Date(),
      elapsedSeconds: 0,
      isPaused: false,
      totalPausedSeconds: 0,
    };

    const interval = setInterval(() => {
      get().tick();
    }, 1000);

    set({ activeTimer: timer, timerInterval: interval });
  },

  pauseTimer: () => {
    set((state) => {
      if (!state.activeTimer || state.activeTimer.isPaused) return state;

      return {
        activeTimer: {
          ...state.activeTimer,
          isPaused: true,
          pausedAt: new Date(),
        },
      };
    });
  },

  resumeTimer: () => {
    set((state) => {
      if (!state.activeTimer || !state.activeTimer.isPaused) return state;

      const pausedDuration = state.activeTimer.pausedAt
        ? Math.floor((new Date().getTime() - state.activeTimer.pausedAt.getTime()) / 1000)
        : 0;

      return {
        activeTimer: {
          ...state.activeTimer,
          isPaused: false,
          pausedAt: undefined,
          totalPausedSeconds: state.activeTimer.totalPausedSeconds + pausedDuration,
        },
      };
    });
  },

  stopTimer: async () => {
    const { activeTimer, timerInterval, createTimeEntry } = get();

    if (!activeTimer) return null;

    if (timerInterval) {
      clearInterval(timerInterval);
    }

    const endTime = new Date();
    const totalSeconds = Math.floor((endTime.getTime() - activeTimer.startTime.getTime()) / 1000);
    const activeSeconds = totalSeconds - activeTimer.totalPausedSeconds;
    const durationMinutes = Math.max(1, Math.floor(activeSeconds / 60));

    const entry = await createTimeEntry({
      task_id: activeTimer.taskId,
      start_time: activeTimer.startTime.toISOString(),
      end_time: endTime.toISOString(),
      duration_minutes: durationMinutes,
    });

    set({ activeTimer: null, timerInterval: null });
    return entry;
  },

  resetTimer: () => {
    const { timerInterval } = get();
    if (timerInterval) {
      clearInterval(timerInterval);
    }
    set({ activeTimer: null, timerInterval: null });
  },

  tick: () => {
    set((state) => {
      if (!state.activeTimer || state.activeTimer.isPaused) return state;

      return {
        activeTimer: {
          ...state.activeTimer,
          elapsedSeconds: state.activeTimer.elapsedSeconds + 1,
        },
      };
    });

    // Tick for Pomodoro if active
    const { pomodoroActive, pomodoroSession } = get();
    if (pomodoroActive && pomodoroSession) {
      set((state) => {
        if (!state.pomodoroSession) return state;

        const timeRemaining = state.pomodoroSession.timeRemaining - 1;

        if (timeRemaining <= 0) {
          // Session completed
          get().nextPomodoroSession();
          return state;
        }

        return {
          pomodoroSession: {
            ...state.pomodoroSession,
            timeRemaining,
          },
        };
      });
    }
  },

  // Pomodoro Actions
  startPomodoro: (taskId) => {
    const { pomodoroSettings, startTimer } = get();

    if (taskId) {
      startTimer(taskId);
    }

    set({
      pomodoroActive: true,
      pomodoroSession: {
        type: 'work',
        sessionsCompleted: 0,
        timeRemaining: pomodoroSettings.workDuration * 60,
      },
    });
  },

  pausePomodoro: () => {
    set({ pomodoroActive: false });
    get().pauseTimer();
  },

  resumePomodoro: () => {
    set({ pomodoroActive: true });
    get().resumeTimer();
  },

  stopPomodoro: () => {
    set({
      pomodoroActive: false,
      pomodoroSession: null,
    });
    get().stopTimer();
  },

  nextPomodoroSession: () => {
    const { pomodoroSession, pomodoroSettings } = get();
    if (!pomodoroSession) return;

    let nextType: 'work' | 'shortBreak' | 'longBreak';
    let sessionsCompleted = pomodoroSession.sessionsCompleted;

    if (pomodoroSession.type === 'work') {
      sessionsCompleted++;
      if (sessionsCompleted % pomodoroSettings.sessionsUntilLongBreak === 0) {
        nextType = 'longBreak';
      } else {
        nextType = 'shortBreak';
      }
    } else {
      nextType = 'work';
    }

    const durations = {
      work: pomodoroSettings.workDuration,
      shortBreak: pomodoroSettings.shortBreak,
      longBreak: pomodoroSettings.longBreak,
    };

    set({
      pomodoroSession: {
        type: nextType,
        sessionsCompleted,
        timeRemaining: durations[nextType] * 60,
      },
    });

    // Auto-start if enabled
    if (
      (nextType === 'work' && pomodoroSettings.autoStartPomodoros) ||
      (nextType !== 'work' && pomodoroSettings.autoStartBreaks)
    ) {
      set({ pomodoroActive: true });
    } else {
      set({ pomodoroActive: false });
    }
  },

  updatePomodoroSettings: (settings) => {
    set((state) => ({
      pomodoroSettings: { ...state.pomodoroSettings, ...settings },
    }));
  },

  // Statistics Actions
  fetchTimeStats: async (projectId, dateRange) => {
    set({ loading: true, error: null });
    try {
      let query = (supabase.from('time_entries') as any).select('*');

      if (projectId) {
        // Would need to join with tasks table to filter by project
        const { data: tasks } = await (supabase
          .from('tasks') as any)
          .select('id')
          .eq('project_id', projectId);

        if (tasks) {
          const taskIds = tasks.map((t: any) => t.id);
          query = query.in('task_id', taskIds);
        }
      }

      if (dateRange) {
        query = query
          .gte('start_time', dateRange.start.toISOString())
          .lte('start_time', dateRange.end.toISOString());
      }

      const { data, error } = await query;

      if (error) throw error;

      // Calculate statistics
      const stats: TimeStats = {
        today: 0,
        thisWeek: 0,
        thisMonth: 0,
        total: 0,
        byTask: {},
        byProject: {},
        byDate: {},
      };

      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const weekStart = new Date(today);
      weekStart.setDate(today.getDate() - today.getDay());
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

      data?.forEach((entry: any) => {
        const minutes = entry.duration_minutes || 0;
        const entryDate = new Date(entry.start_time);
        const dateKey = entryDate.toISOString().split('T')[0];

        stats.total += minutes;
        // 只统计有效的 task_id
        if (entry.task_id) {
          stats.byTask[entry.task_id] = (stats.byTask[entry.task_id] || 0) + minutes;
        }
        stats.byDate[dateKey] = (stats.byDate[dateKey] || 0) + minutes;

        if (entryDate >= today) stats.today += minutes;
        if (entryDate >= weekStart) stats.thisWeek += minutes;
        if (entryDate >= monthStart) stats.thisMonth += minutes;
      });

      set({ timeStats: stats, loading: false });
    } catch (error: unknown) {
      const errorMessage = error && typeof error === 'object' && 'message' in error
        ? String(error.message)
        : 'Unknown error';
      set({ error: errorMessage, loading: false });
    }
  },

  calculateDailyStats: async (date) => {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);

    const { data } = await (supabase
      .from('time_entries') as any)
      .select('duration_minutes')
      .gte('start_time', start.toISOString())
      .lte('start_time', end.toISOString());

    return data?.reduce((sum: number, entry: any) => sum + (entry.duration_minutes || 0), 0) || 0;
  },

  getProductiveHours: () => {
    const { timeEntries } = get();
    const hourMap: Record<number, number> = {};

    timeEntries.forEach((entry) => {
      const hour = new Date(entry.start_time).getHours();
      hourMap[hour] = (hourMap[hour] || 0) + (entry.duration_minutes || 0);
    });

    return Object.entries(hourMap)
      .map(([hour, minutes]) => ({ hour: parseInt(hour), minutes }))
      .sort((a, b) => b.minutes - a.minutes);
  },

  // Helper Methods
  formatTime: (seconds) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs
        .toString()
        .padStart(2, '0')}`;
    } else {
      return `${minutes}:${secs.toString().padStart(2, '0')}`;
    }
  },

  getTotalTimeForTask: (taskId) => {
    const { timeEntries } = get();
    return timeEntries
      .filter((e) => e.task_id && e.task_id === taskId)
      .reduce((sum, e) => sum + (e.duration_minutes || 0), 0);
  },

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  getTotalTimeForProject: (projectId) => {
    // Would need project-task mapping to implement
    return 0;
  },

  exportTimesheet: (format, dateRange) => {
    const { timeEntries } = get();
    let entries = timeEntries;

    if (dateRange) {
      entries = entries.filter((e) => {
        const entryDate = new Date(e.start_time);
        return entryDate >= dateRange.start && entryDate <= dateRange.end;
      });
    }

    if (format === 'json') {
      return JSON.stringify(entries, null, 2);
    } else if (format === 'csv') {
      const headers = ['ID', 'Task ID', 'Start Time', 'End Time', 'Duration (minutes)', 'Description'];
      const rows = entries.map((e) => [
        e.id,
        e.task_id,
        e.start_time,
        e.end_time || '',
        e.duration_minutes || '',
        e.description || '',
      ]);

      return [headers, ...rows].map((row) => row.join(',')).join('\n');
    }

    return '';
  },
}));