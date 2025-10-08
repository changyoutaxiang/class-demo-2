import { create } from 'zustand';
import { supabase } from '@/lib/supabase/client';
import { Project } from '@/types';
import type { ProjectKeyResult, ProjectRiskEntry } from '@/types';
import { Tables, TablesInsert, TablesUpdate, Json } from '@/lib/supabase/database.types';

// 类型辅助：将数据库返回的项目数据转换为 Project 类型
// eslint-disable-next-line @typescript-eslint/no-unused-vars
type DbProject = Tables<'projects'>;
type DbProjectInsert = TablesInsert<'projects'>;
// eslint-disable-next-line @typescript-eslint/no-unused-vars
type DbProjectUpdate = TablesUpdate<'projects'>;

// 辅助函数：标准化项目数据（处理字段兼容性）
// 注意：这里简单地将 DbProject 转换为 Project，扩展字段由外部查询提供
function ensureArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) {
    return value as T[];
  }

  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch (error) {
      console.warn('Failed to parse project JSON array field:', error);
      return [];
    }
  }

  return [];
}

function normalizeProject(dbProject: unknown): Project {
  const project = dbProject as Record<string, unknown>;
  const okrKeyResults = ensureArray<ProjectKeyResult>(project.okr_key_results);
  const riskRegister = ensureArray<ProjectRiskEntry>(project.risk_register);

  return {
    ...(project as Record<string, unknown>),
    okr_objective: (project.okr_objective as string | null | undefined) ?? null,
    okr_key_results: okrKeyResults,
    risk_register: riskRegister,
  } as Project;
}

// 辅助函数：统一错误消息提取
function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  if (error && typeof error === 'object' && 'message' in error) {
    return String(error.message);
  }
  return '未知错误';
}

interface ProjectStore {
  projects: Project[];
  activeProject: Project | null;
  loading: boolean;
  error: string | null;
  filters: {
    groupId?: string;
    status?: string;
    priority?: string;
    search?: string;
  };

  // Actions
  fetchProjects: () => Promise<void>;
  fetchProject: (id: string) => Promise<void>;
  createProject: (project: Partial<Project>) => Promise<Project | null>;
  updateProject: (id: string, updates: Partial<Project>) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  setActiveProject: (project: Project | null) => void;
  setFilters: (filters: Partial<ProjectStore['filters']>) => void;
  clearFilters: () => void;
  searchProjects: (query: string) => void;
}

export const useProjectStore = create<ProjectStore>((set, get) => ({
  projects: [],
  activeProject: null,
  loading: false,
  error: null,
  filters: {},

  fetchProjects: async () => {
    set({ loading: true, error: null });
    try {
      const { filters } = get();
      let query = supabase
        .from('projects')
        .select('*')
        .eq('is_archived', false);  // ✅ 默认不显示归档项目

      if (filters.groupId) {
        query = query.eq('project_group_id', filters.groupId);
      }
      if (filters.status) {
        query = query.eq('status', filters.status);
      }
      if (filters.priority) {
        query = query.eq('priority', filters.priority);
      }
      if (filters.search) {
        query = query.ilike('name', `%${filters.search}%`);
      }

      const { data, error } = await query.order('created_at', { ascending: false });

      if (error) throw error;

      // 标准化数据库返回的项目数据
      const normalizedProjects = (data || []).map(normalizeProject);
      set({ projects: normalizedProjects, loading: false });
    } catch (error: unknown) {
      set({ error: getErrorMessage(error), loading: false });
    }
  },

  fetchProject: async (id: string) => {
    set({ loading: true, error: null });
    try {
      const { data, error } = await supabase
        .from('projects')
        .select(`
          *,
          tasks(
            *,
            subtasks(*),
            time_entries(*)
          )
        `)
        .eq('id', id)
        .single();

      if (error) throw error;

      // 标准化项目数据
      const normalizedProject = data ? normalizeProject(data) : null;
      set({ activeProject: normalizedProject, loading: false });
    } catch (error: unknown) {
      set({ error: getErrorMessage(error), loading: false });
    }
  },

  createProject: async (project: Partial<Project>) => {
    set({ loading: true, error: null });
    try {
      // 准备插入数据：移除扩展字段（非数据库字段），只保留数据库字段
      const {
        // 移除扩展字段
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        allocated_budget,
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        unallocated_budget,
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        tasks_estimated_cost,
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        tasks_actual_cost,
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        budget_utilization,
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        cost_performance,
        budget_detail,
        okr_key_results,
        risk_register,
        ...dbFields
      } = project;

      // ✅ 添加默认值，确保is_archived为false
      const projectWithDefaults: DbProjectInsert = {
        ...dbFields,
        name: dbFields.name || '', // 确保 name 是必填的
        user_id: dbFields.user_id || '', // 确保 user_id 是必填的
        is_archived: false,
        okr_key_results: okr_key_results && okr_key_results.length > 0
          ? (okr_key_results as unknown as Json)
          : ([] as unknown as Json),
        risk_register: risk_register && risk_register.length > 0
          ? (risk_register as unknown as Json)
          : ([] as unknown as Json),
      };

      // 调试日志：查看实际传递的数据
      console.log('创建项目 - 传入数据:', {
        name: projectWithDefaults.name,
        budget: projectWithDefaults.budget,
        budget_type: typeof projectWithDefaults.budget,
      });

      const { data, error } = await supabase
        .from('projects')
        .insert(projectWithDefaults)
        .select()
        .single();

      if (error) throw error;

      // 标准化返回数据
      const normalizedProject = normalizeProject(data);

      set((state) => ({
        projects: [normalizedProject, ...state.projects],
        loading: false
      }));

      return normalizedProject;
    } catch (error: unknown) {
      set({ error: getErrorMessage(error), loading: false });
      return null;
    }
  },

  updateProject: async (id: string, updates: Partial<Project>) => {
    set({ loading: true, error: null });
    try {
      // 准备更新数据：移除扩展字段（非数据库字段），只保留数据库字段
      const {
        // 移除扩展字段
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        allocated_budget,
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        unallocated_budget,
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        tasks_estimated_cost,
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        tasks_actual_cost,
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        budget_utilization,
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        cost_performance,
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        budget_detail,
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        okr_key_results,
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        risk_register,
        ...dbFields
      } = updates;

      const dbUpdates = dbFields as DbProjectUpdate;

      if (okr_key_results !== undefined) {
        dbUpdates.okr_key_results = okr_key_results
          ? (okr_key_results as unknown as Json)
          : ([] as unknown as Json);
      }
      if (risk_register !== undefined) {
        dbUpdates.risk_register = risk_register
          ? (risk_register as unknown as Json)
          : ([] as unknown as Json);
      }

      const { data, error } = await supabase
        .from('projects')
        .update(dbUpdates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;

      // 标准化返回数据
      const normalizedProject = normalizeProject(data);

      set((state) => ({
        projects: state.projects.map((p) => (p.id === id ? normalizedProject : p)),
        activeProject: state.activeProject?.id === id ? normalizedProject : state.activeProject,
        loading: false
      }));
    } catch (error: unknown) {
      set({ error: getErrorMessage(error), loading: false });
    }
  },

  deleteProject: async (id: string) => {
    set({ loading: true, error: null });
    try {
      const { error } = await supabase
        .from('projects')
        .delete()
        .eq('id', id);

      if (error) throw error;

      set((state) => ({
        projects: state.projects.filter((p) => p.id !== id),
        activeProject: state.activeProject?.id === id ? null : state.activeProject,
        loading: false
      }));
    } catch (error: unknown) {
      set({ error: getErrorMessage(error), loading: false });
    }
  },

  setActiveProject: (project) => {
    set({ activeProject: project });
  },

  setFilters: (filters) => {
    set((state) => ({
      filters: { ...state.filters, ...filters }
    }));
  },

  clearFilters: () => {
    set({ filters: {} });
  },

  searchProjects: (query) => {
    set((state) => ({
      filters: { ...state.filters, search: query }
    }));
  }
}));
