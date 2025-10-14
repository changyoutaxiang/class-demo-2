/**
 * 笔记本缓存预热 Hook
 *
 * Week 3 Day 4 优化:
 * - 智能预热: 根据用户行为预测并预加载数据
 * - 减少首次加载时间
 * - 提升用户体验
 *
 * 使用场景:
 * 1. 路由导航前预热 (Link onMouseEnter)
 * 2. 项目切换时预热相关笔记
 * 3. 列表滚动到底部时预热下一页
 */

import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { queryKeys, cachePresets } from '@/lib/query/query-client';
import type { NotebookFilters } from '@/types/notebook';

/**
 * 预热选项
 */
interface PrefetchOptions {
  /** 预热优先级 (默认: normal) */
  priority?: 'low' | 'normal' | 'high';
  /** 是否强制刷新 (默认: false) */
  force?: boolean;
  /** 自定义缓存时间 (默认: 使用 hot 预设) */
  staleTime?: number;
}

/**
 * 缓存预热 Hook
 */
export function usePrefetchNotebooks() {
  const queryClient = useQueryClient();

  /**
   * 预热笔记本列表
   *
   * @example
   * ```tsx
   * const { prefetchList } = usePrefetchNotebooks();
   *
   * // 鼠标悬停时预热
   * <Link
   *   href="/notebooks"
   *   onMouseEnter={() => prefetchList()}
   * >
   *   笔记本
   * </Link>
   * ```
   */
  const prefetchList = async (
    filters?: NotebookFilters,
    options?: PrefetchOptions
  ) => {
    const { priority = 'normal', force = false, staleTime } = options || {};

    // 低优先级: 延迟执行 (不阻塞主线程)
    if (priority === 'low') {
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    // 高优先级: 立即执行
    // normal 优先级: 默认行为

    return queryClient.prefetchQuery({
      queryKey: queryKeys.notebooks.list(filters),
      queryFn: async () => {
        const params = new URLSearchParams();
        if (filters?.project_id) params.append('project_id', filters.project_id);
        if (filters?.is_archived !== undefined) {
          params.append('is_archived', String(filters.is_archived));
        }
        if (filters?.is_favorite !== undefined) {
          params.append('is_favorite', String(filters.is_favorite));
        }

        const response = await fetch(`/api/notebooks?${params}`);
        if (!response.ok) throw new Error('Failed to prefetch notebooks');

        const data = await response.json();
        return data.data?.notebooks || data.notebooks || [];
      },
      staleTime: staleTime ?? cachePresets.hot.staleTime,
      // 如果缓存已存在且未过期，不重复请求
      ...(force ? {} : { staleTime: Infinity }),
    });
  };

  /**
   * 预热单个笔记本详情
   *
   * @example
   * ```tsx
   * const { prefetchDetail } = usePrefetchNotebooks();
   *
   * // 鼠标悬停卡片时预热
   * <NotebookCard
   *   onMouseEnter={() => prefetchDetail(notebook.id)}
   * />
   * ```
   */
  const prefetchDetail = async (
    id: string,
    options?: PrefetchOptions
  ) => {
    const { priority = 'normal', force = false, staleTime } = options || {};

    if (priority === 'low') {
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    return queryClient.prefetchQuery({
      queryKey: queryKeys.notebooks.detail(id),
      queryFn: async () => {
        const response = await fetch(`/api/notebooks/${id}`);
        if (!response.ok) throw new Error('Failed to prefetch notebook');
        return response.json();
      },
      staleTime: staleTime ?? cachePresets.hot.staleTime,
      ...(force ? {} : { staleTime: Infinity }),
    });
  };

  /**
   * 预热项目相关的笔记本
   * 用于项目切换时提前加载
   *
   * @example
   * ```tsx
   * const { prefetchByProject } = usePrefetchNotebooks();
   *
   * // 项目树节点悬停时预热
   * <ProjectTreeNode
   *   onMouseEnter={() => prefetchByProject(project.id)}
   * />
   * ```
   */
  const prefetchByProject = async (
    projectId: string,
    options?: PrefetchOptions
  ) => {
    return prefetchList(
      { project_id: projectId, is_archived: false },
      options
    );
  };

  /**
   * 批量预热多个笔记本详情
   * 用于列表预加载可见范围内的笔记
   *
   * @example
   * ```tsx
   * const { prefetchBatch } = usePrefetchNotebooks();
   *
   * // 滚动到底部时预热下一批
   * useEffect(() => {
   *   if (isNearBottom) {
   *     const nextIds = getNextPageIds();
   *     prefetchBatch(nextIds, { priority: 'low' });
   *   }
   * }, [isNearBottom]);
   * ```
   */
  const prefetchBatch = async (
    ids: string[],
    options?: PrefetchOptions
  ) => {
    const { priority = 'low' } = options || {};

    // 批量预热使用低优先级，避免阻塞
    const promises = ids.map((id, index) =>
      // 每个请求之间间隔 50ms，避免同时发起过多请求
      new Promise(resolve =>
        setTimeout(
          () => resolve(prefetchDetail(id, { ...options, priority })),
          index * 50
        )
      )
    );

    return Promise.all(promises);
  };

  /**
   * 预热模板列表
   * 用于新建笔记对话框打开前
   */
  const prefetchTemplates = async (options?: PrefetchOptions) => {
    const { priority = 'normal', staleTime } = options || {};

    if (priority === 'low') {
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    return queryClient.prefetchQuery({
      queryKey: queryKeys.templates.notebooks(),
      queryFn: async () => {
        const response = await fetch('/api/notebooks/templates');
        if (!response.ok) throw new Error('Failed to prefetch templates');
        return response.json();
      },
      staleTime: staleTime ?? 30 * 60 * 1000, // 模板 30 分钟
    });
  };

  /**
   * 智能预热策略
   * 根据当前上下文自动选择预热内容
   *
   * @example
   * ```tsx
   * const { smartPrefetch } = usePrefetchNotebooks();
   *
   * // 页面加载时智能预热
   * useEffect(() => {
   *   smartPrefetch({
   *     context: 'dashboard',
   *     userHabits: { favoriteProjects: ['proj-1', 'proj-2'] }
   *   });
   * }, []);
   * ```
   */
  const smartPrefetch = async (config: {
    context: 'dashboard' | 'project' | 'notebook-list';
    projectId?: string;
    userHabits?: {
      favoriteProjects?: string[];
      recentNotebooks?: string[];
    };
  }) => {
    const { context, projectId, userHabits } = config;

    switch (context) {
      case 'dashboard':
        // Dashboard: 预热收藏笔记 + 最近更新
        await Promise.all([
          prefetchList({ is_favorite: true }, { priority: 'high' }),
          prefetchList({ is_archived: false }, { priority: 'normal' }),
        ]);

        // 预热用户常用项目的笔记
        if (userHabits?.favoriteProjects) {
          await Promise.all(
            userHabits.favoriteProjects.map(pid =>
              prefetchByProject(pid, { priority: 'low' })
            )
          );
        }
        break;

      case 'project':
        // 项目页: 预热项目笔记 + 模板
        if (projectId) {
          await Promise.all([
            prefetchByProject(projectId, { priority: 'high' }),
            prefetchTemplates({ priority: 'low' }),
          ]);
        }
        break;

      case 'notebook-list':
        // 笔记列表: 预热最近笔记详情
        if (userHabits?.recentNotebooks) {
          await prefetchBatch(
            userHabits.recentNotebooks.slice(0, 5),
            { priority: 'low' }
          );
        }
        break;
    }
  };

  /**
   * 检查缓存状态
   * 用于调试和性能监控
   */
  const getCacheStatus = (id?: string) => {
    if (id) {
      const data = queryClient.getQueryData(queryKeys.notebooks.detail(id));
      const state = queryClient.getQueryState(queryKeys.notebooks.detail(id));
      return {
        isCached: !!data,
        isStale: state?.isInvalidated || false,
        dataUpdatedAt: state?.dataUpdatedAt,
      };
    }

    // 返回整体缓存状态
    const cache = queryClient.getQueryCache();
    const queries = cache.getAll();
    const notebookQueries = queries.filter(q =>
      q.queryKey[0] === 'notebooks'
    );

    return {
      totalQueries: queries.length,
      notebookQueries: notebookQueries.length,
      cachedNotebooks: notebookQueries.filter(q => q.state.data).length,
    };
  };

  return {
    prefetchList,
    prefetchDetail,
    prefetchByProject,
    prefetchBatch,
    prefetchTemplates,
    smartPrefetch,
    getCacheStatus,
  };
}

/**
 * 预热触发器组件
 * 用于声明式预热
 *
 * @example
 * ```tsx
 * import { PrefetchTrigger } from './usePrefetchNotebooks';
 *
 * <PrefetchTrigger
 *   type="list"
 *   filters={{ is_favorite: true }}
 *   trigger="mount" // 或 "hover"
 * />
 * ```
 */
export function PrefetchTrigger({
  type,
  id,
  filters,
  trigger = 'mount',
}: {
  type: 'list' | 'detail' | 'project';
  id?: string;
  filters?: NotebookFilters;
  trigger?: 'mount' | 'hover';
}) {
  const { prefetchList, prefetchDetail, prefetchByProject } = usePrefetchNotebooks();

  const handlePrefetch = () => {
    if (type === 'list') {
      prefetchList(filters);
    } else if (type === 'detail' && id) {
      prefetchDetail(id);
    } else if (type === 'project' && id) {
      prefetchByProject(id);
    }
  };

  // ✅ 修复: useEffect 必须在顶层调用，不能在条件语句中
  useEffect(() => {
    if (trigger === 'mount') {
      handlePrefetch();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger]);

  // hover 触发器在实际使用中通过 onMouseEnter 处理
  // 这里不需要做任何事情

  return null;
}
