import { useEffect } from 'react';
import { useNotebookStore } from '@/store/notebookStore';

/**
 * 预加载笔记本数据的Hook
 * 用于提前加载可能需要的笔记本数据，提升用户体验
 */
export function usePreloadNotebook(notebookIds?: string[]) {
  const fetchNotebook = useNotebookStore(state => state.fetchNotebook);

  useEffect(() => {
    if (!notebookIds || notebookIds.length === 0) return;

    // 使用requestIdleCallback在浏览器空闲时预加载
    const preloadNotebooks = () => {
      notebookIds.forEach(id => {
        // 这个调用会被缓存，所以不会重复请求
        fetchNotebook(id);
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
  }, [notebookIds, fetchNotebook]);
}

/**
 * 预加载相邻的笔记本（用于列表视图）
 */
export function usePreloadAdjacentNotebooks(
  currentNotebookId: string | undefined,
  notebooks: Array<{ id: string }>
) {
  const fetchNotebook = useNotebookStore(state => state.fetchNotebook);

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
        adjacentIds.forEach(id => fetchNotebook(id));
      });
      return () => cancelIdleCallback(idleCallbackId);
    } else {
      const timeoutId = setTimeout(() => {
        adjacentIds.forEach(id => fetchNotebook(id));
      }, 500);
      return () => clearTimeout(timeoutId);
    }
  }, [currentNotebookId, notebooks, fetchNotebook]);
}