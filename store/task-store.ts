import { create } from 'zustand';
import { supabase } from '@/lib/supabase/client';
import { Task } from '@/types';
import { Tables, TablesInsert, TablesUpdate } from '@/lib/supabase/database.types';

// 数据库原始类型
type DbTask = Tables<'tasks'>;
type DbTaskInsert = TablesInsert<'tasks'>;
type DbTaskUpdate = TablesUpdate<'tasks'>;

/**
 * 将数据库任务标准化为应用层任务类型
 * 处理字段名称差异和扩展字段
 */
function normalizeTask(dbTask: DbTask): Task {
  return {
    ...dbTask,
    // 扩展字段（数据库中不存在）
    baseline_start: undefined,
    baseline_end: undefined,
    baseline_progress: undefined,
    cost_variance: undefined,
  };
}

interface TaskFilters {
  projectId?: string;
  status?: string[];
  priority?: string[];
  assignee?: string;
  search?: string;
  dateRange?: {
    start: Date;
    end: Date;
  };
}

interface TaskStore {
  tasks: Task[];
  selectedTasks: string[];
  activeTask: Task | null;
  loading: boolean;
  error: string | null;
  filters: TaskFilters;
  sortOrder: {
    field: string;
    direction: 'asc' | 'desc';
  };

  // Actions
  fetchTasks: (projectId?: string) => Promise<void>;
  fetchTask: (id: string) => Promise<void>;
  createTask: (task: Partial<Task>) => Promise<Task | null>;
  updateTask: (id: string, updates: Partial<Task>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  batchUpdateTasks: (ids: string[], updates: Partial<Task>) => Promise<void>;
  moveTask: (taskId: string, newStatus: string, newIndex?: number) => Promise<void>;

  // Selection
  selectTask: (id: string) => void;
  deselectTask: (id: string) => void;
  toggleTaskSelection: (id: string) => void;
  selectAllTasks: () => void;
  clearSelection: () => void;

  // Filters and Sorting
  setFilters: (filters: Partial<TaskFilters>) => void;
  clearFilters: () => void;
  setSortOrder: (field: string, direction?: 'asc' | 'desc') => void;
  searchTasks: (query: string) => void;

  // UI State
  setActiveTask: (task: Task | null) => void;
}

export const useTaskStore = create<TaskStore>((set, get) => ({
  tasks: [],
  selectedTasks: [],
  activeTask: null,
  loading: false,
  error: null,
  filters: {},
  sortOrder: {
    field: 'created_at',
    direction: 'desc'
  },

  fetchTasks: async (projectId) => {
    set({ loading: true, error: null });
    try {
      const { filters, sortOrder } = get();
      let query = supabase
        .from('tasks')
        .select(`
          *,
          subtasks(id, name, status),
          tags(*),
          attachments(id, filename),
          time_entries(duration_minutes)
        `);

      const effectiveProjectId = projectId || filters.projectId;
      if (effectiveProjectId) {
        query = query.eq('project_id', effectiveProjectId);
      }

      if (filters.status && filters.status.length > 0) {
        query = query.in('status', filters.status);
      }

      if (filters.priority && filters.priority.length > 0) {
        query = query.in('priority', filters.priority);
      }

      if (filters.assignee) {
        query = query.eq('owner', filters.assignee);
      }

      if (filters.search) {
        query = query.or(`name.ilike.%${filters.search}%,description.ilike.%${filters.search}%`);
      }

      if (filters.dateRange) {
        query = query
          .gte('due_date', filters.dateRange.start.toISOString())
          .lte('due_date', filters.dateRange.end.toISOString());
      }

      query = query.order(sortOrder.field, { ascending: sortOrder.direction === 'asc' });

      const { data, error } = await query;

      if (error) throw error;
      set({ tasks: (data || []).map(normalizeTask), loading: false });
    } catch (error: any) {
      set({ error: error.message, loading: false });
    }
  },

  fetchTask: async (id) => {
    set({ loading: true, error: null });
    try {
      const { data, error } = await supabase
        .from('tasks')
        .select(`
          *,
          project:projects(id, name),
          subtasks(
            *,
            dependencies:subtask_dependencies!subtask_id(*)
          ),
          tags(*),
          attachments(*),
          time_entries(*)
        `)
        .eq('id', id)
        .single();

      if (error) throw error;
      set({ activeTask: data ? normalizeTask(data as DbTask) : null, loading: false });
    } catch (error: any) {
      set({ error: error.message, loading: false });
    }
  },

  createTask: async (task) => {
    set({ loading: true, error: null });
    try {
      // 过滤掉扩展字段，只保留数据库支持的字段
      const { baseline_start, baseline_end, baseline_progress, cost_variance, ...dbTask } = task as any;

      const { data, error } = await supabase
        .from('tasks')
        .insert(dbTask as DbTaskInsert)
        .select()
        .single();

      if (error) throw error;

      const normalizedTask = normalizeTask(data);

      set((state) => ({
        tasks: [normalizedTask, ...state.tasks],
        loading: false
      }));

      return normalizedTask;
    } catch (error: any) {
      set({ error: error.message, loading: false });
      return null;
    }
  },

  updateTask: async (id, updates) => {
    set({ loading: true, error: null });
    try {
      // 过滤掉扩展字段，只保留数据库支持的字段
      const { baseline_start, baseline_end, baseline_progress, cost_variance, ...dbUpdates } = updates as any;

      const { data, error } = await supabase
        .from('tasks')
        .update(dbUpdates as DbTaskUpdate)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;

      const normalizedTask = normalizeTask(data);

      set((state) => ({
        tasks: state.tasks.map((t) => (t.id === id ? normalizedTask : t)),
        activeTask: state.activeTask?.id === id ? normalizedTask : state.activeTask,
        loading: false
      }));
    } catch (error: any) {
      set({ error: error.message, loading: false });
    }
  },

  deleteTask: async (id) => {
    set({ loading: true, error: null });
    try {
      const { error } = await supabase
        .from('tasks')
        .delete()
        .eq('id', id);

      if (error) throw error;

      set((state) => ({
        tasks: state.tasks.filter((t) => t.id !== id),
        selectedTasks: state.selectedTasks.filter((tid) => tid !== id),
        activeTask: state.activeTask?.id === id ? null : state.activeTask,
        loading: false
      }));
    } catch (error: any) {
      set({ error: error.message, loading: false });
    }
  },

  batchUpdateTasks: async (ids, updates) => {
    set({ loading: true, error: null });
    try {
      // 过滤掉扩展字段，只保留数据库支持的字段
      const { baseline_start, baseline_end, baseline_progress, cost_variance, ...dbUpdates } = updates as any;

      const { data, error } = await supabase
        .from('tasks')
        .update(dbUpdates as DbTaskUpdate)
        .in('id', ids)
        .select();

      if (error) throw error;

      const normalizedUpdates = normalizeTask({ ...dbUpdates } as DbTask);

      set((state) => ({
        tasks: state.tasks.map((t) =>
          ids.includes(t.id) ? { ...t, ...normalizedUpdates } : t
        ),
        loading: false
      }));
    } catch (error: any) {
      set({ error: error.message, loading: false });
    }
  },

  moveTask: async (taskId, newStatus, newIndex) => {
    set({ loading: true, error: null });
    try {
      const updates: DbTaskUpdate = { status: newStatus };
      if (newIndex !== undefined) {
        updates.position = newIndex;
      }

      const { data, error } = await supabase
        .from('tasks')
        .update(updates)
        .eq('id', taskId)
        .select()
        .single();

      if (error) throw error;

      const normalizedTask = normalizeTask(data);

      set((state) => ({
        tasks: state.tasks.map((t) => (t.id === taskId ? normalizedTask : t)),
        loading: false
      }));
    } catch (error: any) {
      set({ error: error.message, loading: false });
    }
  },

  selectTask: (id) => {
    set((state) => ({
      selectedTasks: [...state.selectedTasks, id]
    }));
  },

  deselectTask: (id) => {
    set((state) => ({
      selectedTasks: state.selectedTasks.filter((tid) => tid !== id)
    }));
  },

  toggleTaskSelection: (id) => {
    set((state) => ({
      selectedTasks: state.selectedTasks.includes(id)
        ? state.selectedTasks.filter((tid) => tid !== id)
        : [...state.selectedTasks, id]
    }));
  },

  selectAllTasks: () => {
    set((state) => ({
      selectedTasks: state.tasks.map((t) => t.id)
    }));
  },

  clearSelection: () => {
    set({ selectedTasks: [] });
  },

  setFilters: (filters) => {
    set((state) => ({
      filters: { ...state.filters, ...filters }
    }));
  },

  clearFilters: () => {
    set({ filters: {} });
  },

  setSortOrder: (field, direction) => {
    set((state) => ({
      sortOrder: {
        field,
        direction: direction || (state.sortOrder.field === field && state.sortOrder.direction === 'asc' ? 'desc' : 'asc')
      }
    }));
  },

  searchTasks: (query) => {
    set((state) => ({
      filters: { ...state.filters, search: query }
    }));
  },

  setActiveTask: (task) => {
    set({ activeTask: task });
  }
}));