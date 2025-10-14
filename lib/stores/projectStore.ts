import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

interface Project {
  id: string;
  name: string;
  icon?: string;
  project_group_id?: string;
}

interface ProjectGroup {
  id: string;
  name: string;
  icon?: string;
}

interface ProjectState {
  // 数据
  projects: Project[];
  projectGroups: ProjectGroup[];

  // UI状态
  isLoading: boolean;
  error: string | null;

  // Actions
  fetchProjects: () => Promise<void>;
  fetchProjectGroups: () => Promise<void>;
  fetchAll: () => Promise<void>; // 同时加载项目和项目组
}

export const useProjectStore = create<ProjectState>()(
  devtools(
    (set, get) => ({
      // 初始状态
      projects: [],
      projectGroups: [],
      isLoading: false,
      error: null,

      // 获取项目列表
      fetchProjects: async () => {
        // 如果已有数据且未过期，直接返回（简单缓存策略）
        if (get().projects.length > 0) {
          return;
        }

        set({ isLoading: true, error: null });
        try {
          const response = await fetch('/api/projects');
          if (!response.ok) {
            throw new Error('Failed to fetch projects');
          }
          const data = await response.json();
          const projects = data.data?.projects || data.projects || [];
          set({ projects, isLoading: false });
        } catch (error) {
          console.error('加载项目失败:', error);
          set({ error: (error as Error).message, isLoading: false });
        }
      },

      // 获取项目组列表
      fetchProjectGroups: async () => {
        // 如果已有数据且未过期，直接返回（简单缓存策略）
        if (get().projectGroups.length > 0) {
          return;
        }

        set({ isLoading: true, error: null });
        try {
          const response = await fetch('/api/project-groups');
          if (!response.ok) {
            throw new Error('Failed to fetch project groups');
          }
          const data = await response.json();
          const groups = data.data?.groups || data.groups || [];
          set({ projectGroups: groups, isLoading: false });
        } catch (error) {
          console.error('加载项目组失败:', error);
          set({ error: (error as Error).message, isLoading: false });
        }
      },

      // 同时加载项目和项目组（并行请求）
      fetchAll: async () => {
        // 如果已有数据，直接返回
        if (get().projects.length > 0 && get().projectGroups.length > 0) {
          return;
        }

        set({ isLoading: true, error: null });
        try {
          const [projectsResponse, groupsResponse] = await Promise.all([
            fetch('/api/projects'),
            fetch('/api/project-groups'),
          ]);

          if (!projectsResponse.ok || !groupsResponse.ok) {
            throw new Error('Failed to fetch data');
          }

          const [projectsData, groupsData] = await Promise.all([
            projectsResponse.json(),
            groupsResponse.json(),
          ]);

          const projects = projectsData.data?.projects || projectsData.projects || [];
          const groups = groupsData.data?.groups || groupsData.groups || [];

          set({ projects, projectGroups: groups, isLoading: false });
        } catch (error) {
          console.error('加载数据失败:', error);
          set({ error: (error as Error).message, isLoading: false });
        }
      },
    })
  )
);
