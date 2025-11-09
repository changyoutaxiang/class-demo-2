/**
 * 数据预加载器
 *
 * 用途：智能预加载和缓存策略，提升用户体验
 * 优化点：
 * - 路由预加载：用户hover时预加载
 * - 智能缓存：基于用户行为预测
 * - 优先级加载：重要数据优先
 */

import type { Project, ProjectGroup } from "@/types";

interface PreloadCache {
  projects: Map<string, Project[]>;
  groups: Map<string, ProjectGroup[]>;
  timestamp: number;
}

// 预加载缓存
const preloadCache: PreloadCache = {
  projects: new Map(),
  groups: new Map(),
  timestamp: 0
};

// 缓存有效期：5分钟
const CACHE_TTL = 5 * 60 * 1000;

/**
 * 预加载项目数据
 * 在用户hover或focus时触发
 */
export async function preloadProjectData(
  userId: string,
  options: { archived?: boolean; myProjects?: boolean } = {}
): Promise<void> {
  try {
    const cacheKey = `${userId}:${options.archived || false}:${options.myProjects || false}`;

    // 检查缓存
    const cached = preloadCache.projects.get(cacheKey);
    if (cached && Date.now() - preloadCache.timestamp < CACHE_TTL) {
      return; // 已有有效缓存
    }

    // 使用低优先级fetch预加载
    const controller = new AbortController();

    // 设置5秒超时，避免影响主流程
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    // 并行预加载项目组和项目
    const preloadPromise = Promise.all([
      // 预加载项目组
      fetch('/api/project-groups', {
        signal: controller.signal,
        priority: 'low' // 低优先级，不阻塞主流程
      }),
      // 预加载项目列表
      fetch(`/api/projects${options.archived ? '?archived=true' : ''}`, {
        signal: controller.signal,
        priority: 'low'
      })
    ]);

    // 不等待结果，只触发预加载
    preloadPromise.then(() => {
      console.log('[Preload] 数据预加载完成');
      clearTimeout(timeoutId);
    }).catch((error) => {
      if (error.name !== 'AbortError') {
        console.warn('[Preload] 预加载失败:', error);
      }
      clearTimeout(timeoutId);
    });

  } catch (error) {
    console.warn('[Preload] 预加载错误:', error);
  }
}

/**
 * 智能预加载策略
 * 基于用户行为预测
 */
export function smartPreload(userId: string, context: {
  hoveredElement?: Element;
  currentPath?: string;
  recentActions?: string[];
}) {
  // 如果用户在项目列表页面hover，预加载项目详情
  if (context.hoveredElement?.closest('[data-project-id]')) {
    const projectId = context.hoveredElement.closest('[data-project-id]')?.getAttribute('data-project-id');
    if (projectId) {
      preloadProjectDetails(projectId);
    }
  }

  // 如果用户经常查看归档项目，预加载归档数据
  if (context.recentActions?.includes('view_archived')) {
    preloadProjectData(userId, { archived: true });
  }
}

/**
 * 预加载项目详情
 */
async function preloadProjectDetails(projectId: string): Promise<void> {
  try {
    // 使用低优先级预加载项目详情
    fetch(`/api/projects/${projectId}`, {
      priority: 'low',
      signal: AbortSignal.timeout(3000) // 3秒超时
    }).catch(() => {
      // 静默失败，不影响用户体验
    });
  } catch {
    // 忽略错误
  }
}

/**
 * 清理预加载缓存
 */
export function clearPreloadCache(): void {
  preloadCache.projects.clear();
  preloadCache.groups.clear();
  preloadCache.timestamp = 0;
}

/**
 * 获取预加载状态（调试用）
 */
export function getPreloadStatus() {
  return {
    projectsCacheSize: preloadCache.projects.size,
    groupsCacheSize: preloadCache.groups.size,
    cacheAge: Date.now() - preloadCache.timestamp
  };
}

/**
 * 鼠标hover事件监听器
 * 用于触发智能预加载
 */
export function setupPreloadListeners(userId: string): () => void {
  let hoverTimer: NodeJS.Timeout;
  let lastHoveredElement: Element | null = null;

  const handleMouseOver = (e: MouseEvent) => {
    const target = e.target as Element;

    // 避免重复处理同一个元素
    if (target === lastHoveredElement) return;
    lastHoveredElement = target;

    // 清除之前的定时器
    clearTimeout(hoverTimer);

    // 延迟200ms触发预加载，避免过度预加载
    hoverTimer = setTimeout(() => {
      smartPreload(userId, {
        hoveredElement: target,
        currentPath: window.location.pathname,
        recentActions: getRecentActions() // 需要从应用状态获取
      });
    }, 200);
  };

  const handleMouseOut = () => {
    clearTimeout(hoverTimer);
    lastHoveredElement = null;
  };

  document.addEventListener('mouseover', handleMouseOver, { passive: true });
  document.addEventListener('mouseout', handleMouseOut, { passive: true });

  // 返回清理函数
  return () => {
    document.removeEventListener('mouseover', handleMouseOver);
    document.removeEventListener('mouseout', handleMouseOut);
    clearTimeout(hoverTimer);
  };
}

/**
 * 获取最近的用户行为（占位符函数）
 * 实际实现需要从应用状态或localStorage获取
 */
function getRecentActions(): string[] {
  // 这里应该从应用状态获取用户的最近行为
  // 暂时返回空数组
  return [];
}

// 缓存清理定时器引用
let cacheCleanupInterval: NodeJS.Timeout | null = null;

/**
 * 启动缓存自动清理
 * 应在应用初始化时调用一次
 */
export function startCacheCleanup(): void {
  if (typeof window === 'undefined' || cacheCleanupInterval !== null) {
    return;
  }

  cacheCleanupInterval = setInterval(() => {
    if (Date.now() - preloadCache.timestamp > CACHE_TTL) {
      clearPreloadCache();
    }
  }, CACHE_TTL);

  if (process.env.NODE_ENV === 'development') {
    console.log('[Preload] Cache cleanup started');
  }
}

/**
 * 停止缓存自动清理
 * 应在应用卸载时调用
 */
export function stopCacheCleanup(): void {
  if (cacheCleanupInterval !== null) {
    clearInterval(cacheCleanupInterval);
    cacheCleanupInterval = null;

    if (process.env.NODE_ENV === 'development') {
      console.log('[Preload] Cache cleanup stopped');
    }
  }
}

// 自动启动缓存清理（向后兼容）
if (typeof window !== 'undefined' && !cacheCleanupInterval) {
  startCacheCleanup();
}

/**
 * 预加载关键数据
 * 在应用启动时调用
 */
export async function preloadCriticalData(userId: string): Promise<void> {
  // 预加载用户的基本数据
  preloadProjectData(userId, { myProjects: true });

  // 预加载项目组
  try {
    fetch('/api/project-groups', {
      priority: 'low',
      signal: AbortSignal.timeout(5000)
    }).catch(() => {});
  } catch {
    // 忽略错误
  }
}

/**
 * 路由预加载器
 * 在路由切换前预加载目标页面数据
 * @returns 清理函数
 */
export function setupRoutePreloader(): () => void {
  if (typeof window === 'undefined') return () => {};

  // 监听路由变化前的hover事件
  const handleMouseOver = (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    const link = target.closest('a[href^="/"]') as HTMLAnchorElement;

    if (link && link.href !== window.location.href) {
      // 预加载目标路由的数据
      const path = new URL(link.href).pathname;

      // 根据路由类型预加载不同数据
      if (path.startsWith('/projects/') && path.includes('/kanban')) {
        // 预加载看板数据
        const projectId = path.split('/')[2];
        if (projectId) {
          preloadProjectDetails(projectId);
        }
      }
    }
  };

  document.addEventListener('mouseover', handleMouseOver, { passive: true });

  // 返回清理函数
  return () => {
    document.removeEventListener('mouseover', handleMouseOver);
  };
}