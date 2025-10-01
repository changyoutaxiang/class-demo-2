import { create } from 'zustand';
import { supabase } from '@/lib/supabase/client';

interface Project {
  id: string;
  name: string;
  description?: string;
  project_group_id: string;
  status: string;
  priority: string;
  start_date?: string;
  end_date?: string;
  progress: number;
  created_at: string;
  updated_at: string;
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
  setFilters: (filters: any) => void;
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
      set({ projects: data || [], loading: false });
    } catch (error: any) {
      set({ error: error.message, loading: false });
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
      set({ activeProject: data, loading: false });
    } catch (error: any) {
      set({ error: error.message, loading: false });
    }
  },

  createProject: async (project: Partial<Project>) => {
    set({ loading: true, error: null });
    try {
      // ✅ 添加默认值，确保is_archived为false
      const projectWithDefaults = {
        ...project,
        is_archived: false,
      };

      // 调试日志：查看实际传递的数据
      console.log('创建项目 - 传入数据:', {
        name: projectWithDefaults.name,
        budget: projectWithDefaults.budget,
        budget_type: typeof projectWithDefaults.budget,
        actual_cost: projectWithDefaults.actual_cost,
        actual_cost_type: typeof projectWithDefaults.actual_cost
      });

      const { data, error } = await supabase
        .from('projects')
        .insert(projectWithDefaults)
        .select()
        .single();

      if (error) throw error;

      set((state) => ({
        projects: [data, ...state.projects],
        loading: false
      }));

      return data;
    } catch (error: any) {
      set({ error: error.message, loading: false });
      return null;
    }
  },

  updateProject: async (id: string, updates: Partial<Project>) => {
    set({ loading: true, error: null });
    try {
      // 调试日志：查看实际更新的数据
      console.log('更新项目 - 传入数据:', {
        id: id,
        budget: updates.budget,
        budget_type: typeof updates.budget,
        actual_cost: updates.actual_cost,
        actual_cost_type: typeof updates.actual_cost,
        全部更新: updates
      });

      const { data, error } = await supabase
        .from('projects')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;

      set((state) => ({
        projects: state.projects.map((p) => (p.id === id ? data : p)),
        activeProject: state.activeProject?.id === id ? data : state.activeProject,
        loading: false
      }));
    } catch (error: any) {
      set({ error: error.message, loading: false });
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
    } catch (error: any) {
      set({ error: error.message, loading: false });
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