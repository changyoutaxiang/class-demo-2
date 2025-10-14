import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/query/query-client';

/**
 * 预加载笔记本数据的Hook（使用 TanStack Query prefetch）
 * 用于提前加载可能需要的笔记本数据，提升用户体验
 */
export function usePreloadNotebook(notebookIds?: string[]) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!notebookIds || notebookIds.length === 0) return;

    // 使用requestIdleCallback在浏览器空闲时预加载
    const preloadNotebooks = () => {
      notebookIds.forEach(id => {
        // TanStack Query 会自动处理缓存，不会重复请求
        queryClient.prefetchQuery({
          queryKey: queryKeys.notebooks.detail(id),
          queryFn: async () => {
            const response = await fetch(`/api/notebooks/${id}`);
            if (!response.ok) throw new Error('Failed to fetch notebook');
            return response.json();
          },
          staleTime: 60000, // 1分钟
        });
      });
    };

    if ('requestIdleCallback' in window) {
      const idleCallbackId = requestIdleCallback(preloadNotebooks);
      return () => cancelIdleCallback(idleCallbackId);
    } else {
      // 降级到setTimeout
      const timeoutId = setTimeout(preloadNotebooks, 100);
      return () => clearTimeout(timeoutId);
    }
  }, [notebookIds, queryClient]);
}

/**
 * 预加载相邻的笔记本（用于列表视图）
 */
export function usePreloadAdjacentNotebooks(
  currentNotebookId: string | undefined,
  notebooks: Array<{ id: string }>
) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!currentNotebookId || !notebooks.length) return;

    const currentIndex = notebooks.findIndex(n => n.id === currentNotebookId);
    if (currentIndex === -1) return;

    const adjacentIds: string[] = [];

    // 预加载前后各2个笔记本
    for (let i = Math.max(0, currentIndex - 2); i <= Math.min(notebooks.length - 1, currentIndex + 2); i++) {
      if (i !== currentIndex) {
        adjacentIds.push(notebooks[i].id);
      }
    }

    // 使用requestIdleCallback延迟预加载
    if ('requestIdleCallback' in window) {
      const idleCallbackId = requestIdleCallback(() => {
        adjacentIds.forEach(id => {
          queryClient.prefetchQuery({
            queryKey: queryKeys.notebooks.detail(id),
            queryFn: async () => {
              const response = await fetch(`/api/notebooks/${id}`);
              if (!response.ok) throw new Error('Failed to fetch notebook');
              return response.json();
            },
            staleTime: 60000,
          });
        });
      });
      return () => cancelIdleCallback(idleCallbackId);
    } else {
      const timeoutId = setTimeout(() => {
        adjacentIds.forEach(id => {
          queryClient.prefetchQuery({
            queryKey: queryKeys.notebooks.detail(id),
            queryFn: async () => {
              const response = await fetch(`/api/notebooks/${id}`);
              if (!response.ok) throw new Error('Failed to fetch notebook');
              return response.json();
            },
            staleTime: 60000,
          });
        });
      }, 500);
      return () => clearTimeout(timeoutId);
    }
  }, [currentNotebookId, notebooks, queryClient]);
}
