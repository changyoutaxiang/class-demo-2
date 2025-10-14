/**
 * TanStack Query 客户端配置
 * 用于统一管理数据获取、缓存和同步
 */

import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // 缓存时间配置
      staleTime: 60 * 1000, // 1分钟内数据被视为新鲜
      gcTime: 5 * 60 * 1000, // 5分钟后垃圾回收 (原cacheTime)

      // 重试策略
      retry: 1, // 失败后重试1次
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),

      // 性能优化
      refetchOnWindowFocus: false, // 窗口聚焦时不自动重新获取
      refetchOnReconnect: true, // 重新连接时重新获取
      refetchOnMount: true, // 组件挂载时重新获取(如果数据过期)

      // 错误处理
      throwOnError: false, // 不抛出错误到组件外部
    },
    mutations: {
      // 突变重试策略
      retry: 0, // 突变失败不重试(避免重复提交)

      // 错误处理
      throwOnError: false,
    },
  },
})

/**
 * 查询键工厂
 * 用于生成一致的查询键,便于缓存管理
 */
export const queryKeys = {
  // 笔记本相关
  notebooks: {
    all: ['notebooks'] as const,
    lists: () => [...queryKeys.notebooks.all, 'list'] as const,
    list: (filters?: Record<string, any>) =>
      [...queryKeys.notebooks.lists(), filters] as const,
    details: () => [...queryKeys.notebooks.all, 'detail'] as const,
    detail: (id: string) => [...queryKeys.notebooks.details(), id] as const,
    search: (query: string, filters?: Record<string, any>) =>
      [...queryKeys.notebooks.all, 'search', query, filters] as const,
  },

  // 项目相关
  projects: {
    all: ['projects'] as const,
    lists: () => [...queryKeys.projects.all, 'list'] as const,
    list: (filters?: Record<string, any>) =>
      [...queryKeys.projects.lists(), filters] as const,
    details: () => [...queryKeys.projects.all, 'detail'] as const,
    detail: (id: string) => [...queryKeys.projects.details(), id] as const,
  },

  // 任务相关
  tasks: {
    all: ['tasks'] as const,
    lists: () => [...queryKeys.tasks.all, 'list'] as const,
    list: (filters?: Record<string, any>) =>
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
}
