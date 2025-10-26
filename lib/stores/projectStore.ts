import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

// 🚀 性能优化: 缓存过期时间（5分钟）
const CACHE_TIMEOUT = 5 * 60 * 1000; // 5分钟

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

  // 🚀 性能优化: 分离的缓存时间戳（避免共享时间戳导致的缓存失效问题）
  lastProjectsFetchTime: number | null;
  lastProjectGroupsFetchTime: number | null;

  // Actions
  fetchProjects: () => Promise<void>;
  fetchProjectGroups: () => Promise<void>;
  fetchAll: () => Promise<void>; // 同时加载项目和项目组
  invalidateCache: () => void; // 🆕 手动失效缓存
}

export const useProjectStore = create<ProjectState>()(
  devtools(
    (set, get) => ({
      // 初始状态
      projects: [],
      projectGroups: [],
      isLoading: false,
      error: null,
      lastProjectsFetchTime: null, // 🚀 初始化项目缓存时间戳
      lastProjectGroupsFetchTime: null, // 🚀 初始化项目组缓存时间戳

      // 🆕 手动失效缓存
      invalidateCache: () => {
        set({
          lastProjectsFetchTime: null,
          lastProjectGroupsFetchTime: null
        });
        if (process.env.NODE_ENV === 'development') {
          console.log('[ProjectStore] Cache invalidated');
        }
      },

      // 获取项目列表
      fetchProjects: async () => {
        const state = get();
        const now = Date.now();

        // 🚀 性能优化: 检查缓存是否有效
        const isCacheValid =
          state.projects.length > 0 &&
          state.lastProjectsFetchTime !== null &&
          now - state.lastProjectsFetchTime < CACHE_TIMEOUT;

        if (isCacheValid) {
          // 🔧 修复P0 bug: 确保isLoading状态正确（避免缓存命中时仍显示loading）
          if (state.isLoading) {
            set({ isLoading: false });
          }
          if (process.env.NODE_ENV === 'development') {
            const cacheAge = Math.floor((now - state.lastProjectsFetchTime!) / 1000);
            console.log(`[ProjectStore] Using cached projects (age: ${cacheAge}s)`);
          }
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
          set({
            projects,
            lastProjectsFetchTime: Date.now(), // 🚀 只更新 projects 的时间戳
            isLoading: false
          });
        } catch (error) {
          console.error('加载项目失败:', error);
          set({ error: (error as Error).message, isLoading: false });
        }
      },

      // 获取项目组列表
      fetchProjectGroups: async () => {
        const state = get();
        const now = Date.now();

        // 🚀 性能优化: 检查缓存是否有效
        const isCacheValid =
          state.projectGroups.length > 0 &&
          state.lastProjectGroupsFetchTime !== null &&
          now - state.lastProjectGroupsFetchTime < CACHE_TIMEOUT;

        if (isCacheValid) {
          // 🔧 修复P0 bug: 确保isLoading状态正确（避免缓存命中时仍显示loading）
          if (state.isLoading) {
            set({ isLoading: false });
          }
          if (process.env.NODE_ENV === 'development') {
            const cacheAge = Math.floor((now - state.lastProjectGroupsFetchTime!) / 1000);
            console.log(`[ProjectStore] Using cached project groups (age: ${cacheAge}s)`);
          }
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
          set({
            projectGroups: groups,
            lastProjectGroupsFetchTime: Date.now(), // 🚀 只更新 projectGroups 的时间戳
            isLoading: false
          });
        } catch (error) {
          console.error('加载项目组失败:', error);
          set({ error: (error as Error).message, isLoading: false });
        }
      },

      // 同时加载项目和项目组（并行请求）
      fetchAll: async () => {
        const state = get();
        const now = Date.now();

        // 🚀 性能优化: 检查缓存是否有效（必须两个数据源都有效）
        const isCacheValid =
          state.projects.length > 0 &&
          state.projectGroups.length > 0 &&
          state.lastProjectsFetchTime !== null &&
          state.lastProjectGroupsFetchTime !== null &&
          now - state.lastProjectsFetchTime < CACHE_TIMEOUT &&
          now - state.lastProjectGroupsFetchTime < CACHE_TIMEOUT;

        if (isCacheValid) {
          // 🔧 修复P0 bug: 确保isLoading状态正确（避免缓存命中时仍显示loading）
          if (state.isLoading) {
            set({ isLoading: false });
          }
          if (process.env.NODE_ENV === 'development') {
            const projectsCacheAge = Math.floor((now - state.lastProjectsFetchTime!) / 1000);
            const groupsCacheAge = Math.floor((now - state.lastProjectGroupsFetchTime!) / 1000);
            console.log(`[ProjectStore] Using cached data (projects: ${projectsCacheAge}s, groups: ${groupsCacheAge}s)`);
          }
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

          const fetchTime = Date.now();
          set({
            projects,
            projectGroups: groups,
            lastProjectsFetchTime: fetchTime, // 🚀 同时更新两个时间戳
            lastProjectGroupsFetchTime: fetchTime,
            isLoading: false
          });

          if (process.env.NODE_ENV === 'development') {
            console.log('[ProjectStore] Data fetched and cached', {
              projectsCount: projects.length,
              groupsCount: groups.length,
            });
          }
        } catch (error) {
          console.error('加载数据失败:', error);
          set({ error: (error as Error).message, isLoading: false });
        }
      },
    })
  )
);
