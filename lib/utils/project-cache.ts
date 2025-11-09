import type { Project } from '@/types';
import type { ProjectCardSummary } from '@/components/projects/project-card-neo';
import { projectToCardSummary } from '@/components/projects/project-card-neo/transformers';

// 缓存存储结构：Map<cacheKey, {summary, timestamp}>
const projectSummaryCache = new Map<string, {
  summary: ProjectCardSummary;
  timestamp: number;
}>();

// 缓存有效期：5秒
const CACHE_TTL = 5000;

// 最大缓存数量
const MAX_CACHE_SIZE = 100;

/**
 * 获取缓存的项目摘要数据（依赖注入优化版）
 * @param project - 原始项目数据
 * @param options - 转换选项
 * @param converter - 转换函数（依赖注入，避免循环依赖和路径问题）
 * @returns 项目摘要数据
 */
export const getCachedProjectSummary = (
  project: Project,
  options: Parameters<typeof import('@/components/projects/project-card-neo/transformers').projectToCardSummary>[1],
  converter: (project: Project, options: any) => ProjectCardSummary = projectToCardSummary
): ProjectCardSummary => {
  // 创建缓存key：项目ID + 更新时间 + 选项哈希
  const optionsHash = JSON.stringify({
    href: options?.href,
    documents: options?.documents?.map(d => d.id).sort(), // 只存僭ID列表，减少体积
  });
  const cacheKey = `${project.id}:${project.updated_at || ''}:${optionsHash}`;

  // 检查缓存
  const cached = projectSummaryCache.get(cacheKey);
  const now = Date.now();

  // 命中缓存且未过期
  if (cached && (now - cached.timestamp) < CACHE_TTL) {
    if (process.env.NODE_ENV === 'development') {
      console.log(`[Cache Hit] ${project.name} (key: ${cacheKey})`);
    }

    // 🎯 Week 3 优化：发送缓存命中事件
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('project-cache-hit', {
        detail: { projectId: project.id, cacheKey }
      }));
    }

    return cached.summary;
  }

  // 未命中，使用注入的转换函数（避免循环依赖）
  const summary = converter(project, options);

  // 缓存清理：防止内存泄漏
  if (projectSummaryCache.size >= MAX_CACHE_SIZE) {
    // 删除最旧的缓存项（Map按插入顺序）
    const firstKey = projectSummaryCache.keys().next().value;
    if (firstKey) {
      projectSummaryCache.delete(firstKey);
      if (process.env.NODE_ENV === 'development') {
        console.log(`[Cache Evicted] ${firstKey}`);
      }
    }
  }

  // 存储到缓存
  projectSummaryCache.set(cacheKey, {
    summary,
    timestamp: now,
  });

  if (process.env.NODE_ENV === 'development') {
    console.log(`[Cache Miss] ${project.name} (new cache created)`);
    console.log(`[Cache Size] ${projectSummaryCache.size} items`);
  }

  // 🎯 Week 3 优化：发送缓存未命中事件
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('project-cache-miss', {
      detail: { projectId: project.id, cacheKey }
    }));
  }

  return summary;
};

/**
 * 清除指定项目的缓存
 * @param projectId - 项目ID
 */
export const clearProjectCache = (projectId: string) => {
  const keysToDelete = [...projectSummaryCache.keys()]
    .filter(key => key.startsWith(`${projectId}:`));

  keysToDelete.forEach(key => {
    projectSummaryCache.delete(key);
    if (process.env.NODE_ENV === 'development') {
      console.log(`[Cache Cleared] ${key}`);
    }
  });
};

/**
 * 清除所有缓存
 */
export const clearAllProjectCache = () => {
  const count = projectSummaryCache.size;
  projectSummaryCache.clear();
  if (process.env.NODE_ENV === 'development') {
    console.log(`[Cache Cleared All] ${count} items removed`);
  }
};

/**
 * 获取缓存统计信息（仅开发环境使用）
 */
export const getCacheStats = () => {
  if (process.env.NODE_ENV !== 'development') {
    return null;
  }

  return {
    size: projectSummaryCache.size,
    maxSize: MAX_CACHE_SIZE,
    ttl: CACHE_TTL,
    keys: [...projectSummaryCache.keys()],
  };
};
