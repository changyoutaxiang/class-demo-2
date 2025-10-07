/**
 * 内存缓存工具类
 * 用于服务端 API 路由的临时缓存
 * Day 11: 后端优化 - 缓存系统
 */

interface CacheEntry<T> {
  value: T;
  expiry: number;
}

class MemoryCache {
  private cache: Map<string, CacheEntry<any>> = new Map();
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor(
    private defaultTTL: number = 300000, // 默认 5 分钟
    private maxSize: number = 1000, // 最大缓存条目数
    private cleanupIntervalMs: number = 60000 // 每分钟清理一次
  ) {
    this.startCleanup();
  }

  /**
   * 设置缓存
   */
  set<T>(key: string, value: T, ttl?: number): void {
    // 如果缓存已满，清除最旧的条目
    if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) {
        this.cache.delete(firstKey);
      }
    }

    const expiryTime = Date.now() + (ttl ?? this.defaultTTL);
    this.cache.set(key, {
      value,
      expiry: expiryTime,
    });
  }

  /**
   * 获取缓存
   */
  get<T>(key: string): T | null {
    const entry = this.cache.get(key);

    if (!entry) {
      return null;
    }

    // 检查是否过期
    if (Date.now() > entry.expiry) {
      this.cache.delete(key);
      return null;
    }

    return entry.value as T;
  }

  /**
   * 删除缓存
   */
  delete(key: string): boolean {
    return this.cache.delete(key);
  }

  /**
   * 删除匹配模式的所有缓存
   */
  deletePattern(pattern: string | RegExp): number {
    let count = 0;
    const regex = typeof pattern === 'string' ? new RegExp(pattern) : pattern;

    for (const key of this.cache.keys()) {
      if (regex.test(key)) {
        this.cache.delete(key);
        count++;
      }
    }

    return count;
  }

  /**
   * 删除指定前缀的所有缓存（deletePattern 的别名）
   */
  invalidateByPrefix(prefix: string): number {
    return this.deletePattern(`^${prefix}`);
  }

  /**
   * 检查缓存是否存在且未过期
   */
  has(key: string): boolean {
    const entry = this.cache.get(key);
    if (!entry) return false;

    if (Date.now() > entry.expiry) {
      this.cache.delete(key);
      return false;
    }

    return true;
  }

  /**
   * 清空所有缓存
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * 获取缓存大小
   */
  size(): number {
    return this.cache.size;
  }

  /**
   * 获取所有缓存键
   */
  keys(): string[] {
    return Array.from(this.cache.keys());
  }

  /**
   * 获取缓存统计信息
   */
  stats(): {
    size: number;
    maxSize: number;
    hitRate: number;
    keys: string[];
  } {
    return {
      size: this.cache.size,
      maxSize: this.maxSize,
      hitRate: 0, // TODO: 实现命中率统计
      keys: Array.from(this.cache.keys()),
    };
  }

  /**
   * 获取缓存统计信息（简化版本，用于 cache-warmup）
   */
  getStats(): {
    size: number;
    hitRate: number;
  } {
    return {
      size: this.cache.size,
      hitRate: 0, // TODO: 实现命中率统计
    };
  }

  /**
   * 启动自动清理过期缓存
   */
  private startCleanup(): void {
    this.cleanupInterval = setInterval(() => {
      const now = Date.now();
      let cleaned = 0;

      for (const [key, entry] of this.cache.entries()) {
        if (now > entry.expiry) {
          this.cache.delete(key);
          cleaned++;
        }
      }

      if (cleaned > 0) {
        console.log(`[MemoryCache] Cleaned ${cleaned} expired entries`);
      }
    }, this.cleanupIntervalMs);
  }

  /**
   * 停止自动清理
   */
  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.cache.clear();
  }
}

// 创建全局单例实例
const globalCache = new MemoryCache(
  300000, // 5 分钟 TTL
  1000, // 最大 1000 条缓存
  60000 // 每分钟清理一次
);

/**
 * 缓存键生成器
 */
export const CacheKeys = {
  projects: {
    list: (userId: string, groupId?: string, status?: string, priority?: string) =>
      `projects:list:${userId}:${groupId || 'all'}:${status || 'all'}:${priority || 'all'}`,
    detail: (projectId: string) => `projects:detail:${projectId}`,
    stats: (projectId: string) => `projects:stats:${projectId}`,
  },
  tasks: {
    list: (projectId?: string, status?: string, assignee?: string) =>
      `tasks:list:${projectId || 'all'}:${status || 'all'}:${assignee || 'all'}`,
    detail: (taskId: string) => `tasks:detail:${taskId}`,
  },
  notebooks: {
    list: (userId: string, filters: string) => `notebooks:list:${userId}:${filters}`,
    detail: (notebookId: string) => `notebooks:detail:${notebookId}`,
    search: (userId: string, query: string) => `notebooks:search:${userId}:${query}`,
  },
  ai: {
    conversation: (conversationId: string) => `ai:conversation:${conversationId}`,
    features: (userId: string) => `ai:features:${userId}`,
  },
  budgets: {
    list: (projectId: string) => `budgets:list:${projectId}`,
    detail: (budgetId: string) => `budgets:detail:${budgetId}`,
  },
};

/**
 * 缓存失效工具
 */
export const CacheInvalidation = {
  /**
   * 项目相关缓存失效
   */
  invalidateProject(projectId: string, userId: string): void {
    globalCache.deletePattern(`projects:.*:${userId}`);
    globalCache.delete(CacheKeys.projects.detail(projectId));
    globalCache.delete(CacheKeys.projects.stats(projectId));
    globalCache.deletePattern(`tasks:list:${projectId}:.*`);
  },

  /**
   * 任务相关缓存失效
   */
  invalidateTask(taskId: string, projectId: string): void {
    globalCache.delete(CacheKeys.tasks.detail(taskId));
    globalCache.deletePattern(`tasks:list:${projectId}:.*`);
    globalCache.deletePattern(`projects:.*`); // 任务状态改变会影响项目统计
  },

  /**
   * 笔记本相关缓存失效
   */
  invalidateNotebook(notebookId: string, userId: string): void {
    globalCache.delete(CacheKeys.notebooks.detail(notebookId));
    globalCache.deletePattern(`notebooks:.*:${userId}`);
  },

  /**
   * AI 对话相关缓存失效
   */
  invalidateAIConversation(conversationId: string, userId: string): void {
    globalCache.delete(CacheKeys.ai.conversation(conversationId));
    globalCache.deletePattern(`ai:.*:${userId}`);
  },

  /**
   * 清空用户所有缓存
   */
  invalidateUser(userId: string): void {
    globalCache.deletePattern(`.*:${userId}`);
  },
};

/**
 * 缓存装饰器（用于 API 路由）
 */
export function withCache<T>(
  keyGenerator: (...args: any[]) => string,
  ttl?: number
) {
  return (
    target: any,
    propertyKey: string,
    descriptor: PropertyDescriptor
  ) => {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      const cacheKey = keyGenerator(...args);

      // 尝试从缓存获取
      const cached = globalCache.get<T>(cacheKey);
      if (cached !== null) {
        console.log(`[Cache HIT] ${cacheKey}`);
        return cached;
      }

      console.log(`[Cache MISS] ${cacheKey}`);

      // 执行原始方法
      const result = await originalMethod.apply(this, args);

      // 存入缓存
      globalCache.set(cacheKey, result, ttl);

      return result;
    };

    return descriptor;
  };
}

// 导出类型和实例
export { MemoryCache };
export default globalCache;
