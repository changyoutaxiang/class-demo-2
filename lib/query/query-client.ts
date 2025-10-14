/**
 * TanStack Query 客户端配置
 * 用于统一管理数据获取、缓存和同步
 *
 * 缓存策略分层:
 * - 热数据(notebooks, projects): 5分钟 staleTime, 30分钟 gcTime
 * - 温数据(tasks, templates): 2分钟 staleTime, 15分钟 gcTime
 * - 冷数据(统计数据): 1分钟 staleTime, 10分钟 gcTime
 *
 * Week 3 Day 3 优化:
 * - 增加默认缓存时间，减少不必要的网络请求
 * - 优化重试策略，降低服务器压力
 * - 智能缓存失效，避免过度重新获取
 */

import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // 缓存时间配置 (热数据策略)
      staleTime: 5 * 60 * 1000, // 5分钟内数据被视为新鲜
      gcTime: 30 * 60 * 1000, // 30分钟后垃圾回收 (原cacheTime)

      // 重试策略 (优化后)
      retry: 2, // 失败后重试2次 (增加成功率)
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),

      // 性能优化
      refetchOnWindowFocus: false, // 窗口聚焦时不自动重新获取 (减少不必要请求)
      refetchOnReconnect: true, // 重新连接时重新获取 (保证数据同步)
      refetchOnMount: false, // 组件挂载时不重新获取 (信任缓存)

      // 错误处理
      throwOnError: false, // 不抛出错误到组件外部

      // 网络模式
      networkMode: 'online', // 在线时才发起请求
    },
    mutations: {
      // 突变重试策略
      retry: 0, // 突变失败不重试(避免重复提交)
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),

      // 错误处理
      throwOnError: false,

      // 网络模式
      networkMode: 'online',
    },
  },
})

/**
 * 缓存配置预设
 * 根据数据更新频率提供不同的缓存策略
 */
export const cachePresets = {
  /**
   * 热数据配置
   * 适用于: notebooks, projects, 频繁访问的列表数据
   * 策略: 长缓存时间，减少重复请求
   */
  hot: {
    staleTime: 5 * 60 * 1000, // 5分钟
    gcTime: 30 * 60 * 1000, // 30分钟
    refetchOnMount: false,
    refetchOnWindowFocus: false,
  },

  /**
   * 温数据配置
   * 适用于: tasks, templates, 中等更新频率的数据
   * 策略: 中等缓存时间，平衡新鲜度和性能
   */
  warm: {
    staleTime: 2 * 60 * 1000, // 2分钟
    gcTime: 15 * 60 * 1000, // 15分钟
    refetchOnMount: false,
    refetchOnWindowFocus: false,
  },

  /**
   * 冷数据配置
   * 适用于: 统计数据, 仪表板数据, 低更新频率的数据
   * 策略: 短缓存时间，保证数据新鲜度
   */
  cold: {
    staleTime: 1 * 60 * 1000, // 1分钟
    gcTime: 10 * 60 * 1000, // 10分钟
    refetchOnMount: true, // 挂载时刷新
    refetchOnWindowFocus: false,
  },

  /**
   * 实时数据配置
   * 适用于: AI分析结果, 实时通知, 需要立即反馈的数据
   * 策略: 不缓存，每次获取最新数据
   */
  realtime: {
    staleTime: 0, // 立即过期
    gcTime: 0, // 不缓存
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  },
} as const

/**
 * 查询键类型定义
 * Week 3 Day 4 优化: 增强类型安全
 */
export type NotebookFilters = {
  project_id?: string;
  task_id?: string;
  type?: string;
  tags?: string[];
  is_archived?: boolean;
  is_favorite?: boolean;
  search?: string;
};

export type ProjectFilters = {
  project_group_id?: string;
  status?: string;
  priority?: string;
  is_archived?: boolean;
};

export type TaskFilters = {
  project_id?: string;
  status?: string;
  priority?: string;
  assigned_to?: string;
};

/**
 * 查询键工厂
 * 用于生成一致的查询键,便于缓存管理
 *
 * Week 3 Day 4 优化:
 * - 使用明确的类型定义替代 Record<string, any>
 * - 提升类型安全和 IDE 智能提示
 * - 减少类型错误风险
 */
export const queryKeys = {
  // 笔记本相关
  notebooks: {
    all: ['notebooks'] as const,
    lists: () => [...queryKeys.notebooks.all, 'list'] as const,
    list: (filters?: NotebookFilters) =>
      [...queryKeys.notebooks.lists(), filters] as const,
    details: () => [...queryKeys.notebooks.all, 'detail'] as const,
    detail: (id: string) => [...queryKeys.notebooks.details(), id] as const,
    search: (query: string, filters?: NotebookFilters) =>
      [...queryKeys.notebooks.all, 'search', query, filters] as const,
  },

  // 项目相关
  projects: {
    all: ['projects'] as const,
    lists: () => [...queryKeys.projects.all, 'list'] as const,
    list: (filters?: ProjectFilters) =>
      [...queryKeys.projects.lists(), filters] as const,
    details: () => [...queryKeys.projects.all, 'detail'] as const,
    detail: (id: string) => [...queryKeys.projects.details(), id] as const,
  },

  // 任务相关
  tasks: {
    all: ['tasks'] as const,
    lists: () => [...queryKeys.tasks.all, 'list'] as const,
    list: (filters?: TaskFilters) =>
      [...queryKeys.tasks.lists(), filters] as const,
    details: () => [...queryKeys.tasks.all, 'detail'] as const,
    detail: (id: string) => [...queryKeys.tasks.details(), id] as const,
  },

  // 模板相关
  templates: {
    all: ['templates'] as const,
    notebooks: () => [...queryKeys.templates.all, 'notebooks'] as const,
    projects: () => [...queryKeys.templates.all, 'projects'] as const,
  },
} as const;
