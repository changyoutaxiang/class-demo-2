import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import {
  Notebook,
  NotebookTemplate,
  CreateNotebookInput,
  UpdateNotebookInput,
  NotebookFilters,
  NotebookWithRelations
} from '@/types/notebook';

interface NotebookState {
  // 数据
  notebooks: NotebookWithRelations[];
  currentNotebook: NotebookWithRelations | null;
  templates: NotebookTemplate[];
  notebookCache: Map<string, { data: NotebookWithRelations; timestamp: number }>;

  // UI状态
  isLoading: boolean; // 用于笔记列表的加载状态
  isLoadingNotebook: boolean; // 用于单个笔记的加载状态
  error: string | null;
  filters: NotebookFilters;
  searchQuery: string;

  // Actions
  // 获取记事本列表
  fetchNotebooks: (filters?: NotebookFilters) => Promise<void>;
  // 智能搜索记事本
  searchNotebooks: (query: string, filters?: NotebookFilters) => Promise<void>;
  // 获取单个记事本
  fetchNotebook: (id: string) => Promise<void>;
  // 创建记事本
  createNotebook: (input: CreateNotebookInput) => Promise<Notebook>;
  // 更新记事本
  updateNotebook: (id: string, input: UpdateNotebookInput) => Promise<void>;
  // 删除记事本
  deleteNotebook: (id: string) => Promise<void>;
  // 切换收藏状态
  toggleFavorite: (id: string) => Promise<void>;
  // 获取模板列表
  fetchTemplates: () => Promise<void>;

  // UI Actions
  setCurrentNotebook: (notebook: NotebookWithRelations | null) => void;
  setFilters: (filters: NotebookFilters) => void;
  setSearchQuery: (query: string) => void;
  clearError: () => void;
}

export const useNotebookStore = create<NotebookState>()(
  devtools(
    (set, get) => ({
        // 初始状态
        notebooks: [],
        currentNotebook: null,
        templates: [],
        notebookCache: new Map(),
        isLoading: false,
        isLoadingNotebook: false,
        error: null,
        filters: {},
        searchQuery: '',

        // 获取记事本列表
        fetchNotebooks: async (filters?: NotebookFilters) => {
          set({ isLoading: true, error: null });
          try {
            const params = new URLSearchParams();
            const activeFilters = filters || get().filters;

            if (activeFilters.project_id) params.append('project_id', activeFilters.project_id);
            if (activeFilters.task_id) params.append('task_id', activeFilters.task_id);
            if (activeFilters.type) params.append('type', activeFilters.type);
            if (activeFilters.tags?.length) params.append('tags', activeFilters.tags.join(','));
            if (activeFilters.is_archived !== undefined) params.append('is_archived', String(activeFilters.is_archived));
            if (activeFilters.is_favorite !== undefined) params.append('is_favorite', String(activeFilters.is_favorite));
            if (activeFilters.search) params.append('search', activeFilters.search);

            console.log('📋 Fetching notebooks with params:', params.toString());
            const response = await fetch(`/api/notebooks?${params}`);
            if (!response.ok) {
              throw new Error('Failed to fetch notebooks');
            }
            const data = await response.json();
            console.log('📦 API Response:', data);

            // API返回 { success: true, data: { notebooks: [...], pagination: {...} } } 格式
            const notebooks = data.data?.notebooks || data.notebooks || [];
            console.log('📚 Notebooks array:', notebooks);
            console.log('📊 Notebooks count:', notebooks.length);

            set({ notebooks, isLoading: false });
          } catch (error) {
            console.error('❌ Error fetching notebooks:', error);
            set({ error: (error as Error).message, isLoading: false });
          }
        },

        // 智能搜索记事本
        searchNotebooks: async (query: string, filters?: NotebookFilters) => {
          if (!query.trim()) {
            // 如果搜索为空，使用普通获取
            return get().fetchNotebooks(filters);
          }

          set({ isLoading: true, error: null, searchQuery: query });
          try {
            const params = new URLSearchParams();
            params.append('q', query);

            const activeFilters = filters || get().filters;
            if (activeFilters.project_id) params.append('project_id', activeFilters.project_id);
            if (activeFilters.task_id) params.append('task_id', activeFilters.task_id);
            if (activeFilters.type) params.append('type', activeFilters.type);
            if (activeFilters.tags?.length) params.append('tags', activeFilters.tags.join(','));
            if (activeFilters.is_archived !== undefined) params.append('is_archived', String(activeFilters.is_archived));

            const response = await fetch(`/api/notebooks/search?${params}`);
            if (!response.ok) {
              throw new Error('Failed to search notebooks');
            }
            const data = await response.json();
            // 处理包装的数据格式
            const notebooks = data.data?.notebooks || data.notebooks || [];
            set({ notebooks, isLoading: false });
          } catch (error) {
            set({ error: (error as Error).message, isLoading: false });
          }
        },

        // 获取单个记事本
        fetchNotebook: async (id: string) => {
          // 检查内存缓存
          const cached = get().notebookCache.get(id);
          const cacheAge = cached ? Date.now() - cached.timestamp : Infinity;
          const maxCacheAge = 60000; // 缓存60秒

          if (cached && cacheAge < maxCacheAge) {
            console.log('📝 Using cached notebook:', id);
            set({ currentNotebook: cached.data, isLoadingNotebook: false });
            return;
          }

          // 如果当前笔记本已经是要获取的，且数据存在，则使用它
          const current = get().currentNotebook;
          if (current?.id === id) {
            console.log('📝 Using current notebook:', id);
            // 使用不可变更新来同时更新缓存和状态
            set(state => {
              const newCache = new Map(state.notebookCache);
              newCache.set(id, { data: current, timestamp: Date.now() });
              return {
                notebookCache: newCache,
                currentNotebook: current,
                isLoadingNotebook: false
              };
            });
            return;
          }

          set({ isLoadingNotebook: true, error: null });
          try {
            const response = await fetch(`/api/notebooks/${id}`);
            if (!response.ok) {
              throw new Error('Failed to fetch notebook');
            }
            const data = await response.json();

            // 使用不可变更新来同时更新缓存和状态
            set(state => {
              const newCache = new Map(state.notebookCache);
              newCache.set(id, { data, timestamp: Date.now() });
              return {
                notebookCache: newCache,
                currentNotebook: data,
                isLoadingNotebook: false
              };
            });
          } catch (error) {
            set({ error: (error as Error).message, isLoadingNotebook: false });
          }
        },

        // 创建记事本
        createNotebook: async (input: CreateNotebookInput) => {
          set({ isLoading: true, error: null });
          try {
            console.log('📝 创建笔记请求参数:', input);
            const response = await fetch('/api/notebooks', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(input),
            });
            if (!response.ok) {
              const errorText = await response.text();
              console.error('❌ API 错误响应:', errorText);
              throw new Error('Failed to create notebook');
            }
            const responseData = await response.json();

            // 处理包装的API响应格式
            const notebook = responseData.data || responseData;
            console.log('创建记事本API响应:', responseData);
            console.log('提取的记事本数据:', notebook);

            // 乐观更新：立即添加到列表中，不等待 fetchNotebooks
            set(state => ({
              notebooks: [notebook, ...state.notebooks],
              currentNotebook: notebook,
              isLoading: false,
            }));

            // 移除后台刷新，避免无限循环状态更新
            // 注释：乐观更新已经足够，无需额外调用 fetchNotebooks

            return notebook;
          } catch (error) {
            set({ error: (error as Error).message, isLoading: false });
            throw error;
          }
        },

        // 更新记事本
        updateNotebook: async (id: string, input: UpdateNotebookInput) => {
          // 不显示 loading 状态以避免 UI 闪烁
          
          // 乐观更新：立即更新 UI，不等待网络请求
          const previousState = {
            currentNotebook: get().currentNotebook,
            notebooks: get().notebooks,
          };

          // 立即更新本地状态 - 使用单次set调用
          const updateData = (notebook: NotebookWithRelations) => ({
            ...notebook,
            ...input,
            updated_at: new Date().toISOString(),
          });

          set(state => {
            const updatedCurrent = state.currentNotebook?.id === id
              ? updateData(state.currentNotebook)
              : state.currentNotebook;

            const updatedNotebooks = state.notebooks.map(n =>
              n.id === id ? updateData(n) : n
            );

            return {
              currentNotebook: updatedCurrent,
              notebooks: updatedNotebooks
            };
          });

          // 异步发送请求到服务器
          try {
            const response = await fetch(`/api/notebooks/${id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(input),
            });
            if (!response.ok) {
              throw new Error('Failed to update notebook');
            }
            const data = await response.json();

            // 使用不可变更新来同时更新缓存和状态
            set(state => {
              const newCache = new Map(state.notebookCache);
              newCache.set(id, { data, timestamp: Date.now() });

              const updatedCurrent = state.currentNotebook?.id === id
                ? data
                : state.currentNotebook;

              const updatedNotebooks = state.notebooks.map(n =>
                n.id === id ? data : n
              );

              return {
                notebookCache: newCache,
                currentNotebook: updatedCurrent,
                notebooks: updatedNotebooks
              };
            });
          } catch (error) {
            // 请求失败，回滚到之前的状态
            console.error('更新笔记失败，回滚更改:', error);
            set({
              currentNotebook: previousState.currentNotebook,
              notebooks: previousState.notebooks,
              error: (error as Error).message,
            });
            throw error;
          }
        },

        // 删除记事本
        deleteNotebook: async (id: string) => {
          set({ isLoading: true, error: null });
          try {
            const response = await fetch(`/api/notebooks/${id}`, {
              method: 'DELETE',
            });
            if (!response.ok) {
              throw new Error('Failed to delete notebook');
            }

            // 从列表中移除
            set(state => ({
              notebooks: state.notebooks.filter(n => n.id !== id),
              currentNotebook: state.currentNotebook?.id === id ? null : state.currentNotebook,
              isLoading: false,
            }));
          } catch (error) {
            set({ error: (error as Error).message, isLoading: false });
          }
        },

        // 切换收藏状态
        toggleFavorite: async (id: string) => {
          try {
            // 先找到当前记事本
            const notebook = get().notebooks.find(n => n.id === id);
            if (!notebook) return;

            // 更新收藏状态
            const newFavoriteStatus = !notebook.is_favorite;

            const response = await fetch(`/api/notebooks/${id}`, {
              method: 'PUT',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                is_favorite: newFavoriteStatus,
              }),
            });

            if (!response.ok) {
              throw new Error('Failed to toggle favorite');
            }

            // 更新本地状态
            set(state => ({
              notebooks: state.notebooks.map(n =>
                n.id === id ? { ...n, is_favorite: newFavoriteStatus } : n
              ),
              currentNotebook: state.currentNotebook?.id === id
                ? { ...state.currentNotebook, is_favorite: newFavoriteStatus }
                : state.currentNotebook,
            }));
          } catch (error) {
            set({ error: (error as Error).message });
          }
        },

        // 获取模板列表
        fetchTemplates: async () => {
          try {
            const response = await fetch('/api/notebooks/templates');
            if (!response.ok) {
              throw new Error('Failed to fetch templates');
            }
            const data = await response.json();
            set({ templates: data });
          } catch (error) {
            set({ error: (error as Error).message });
          }
        },

        // UI Actions
        setCurrentNotebook: (notebook) => set({ currentNotebook: notebook }),
        setFilters: (filters) => set({ filters }),
        setSearchQuery: (query) => set({ searchQuery: query }),
        clearError: () => set({ error: null }),
      })
  )
);