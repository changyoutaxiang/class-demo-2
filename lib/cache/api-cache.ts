/**
 * API缓存管理器
 * 用于缓存API响应，减少重复请求，提升页面切换性能
 */

interface CacheItem {
  data: any;
  timestamp: number;
  expiry: number;
}

export class APICache {
  private cache = new Map<string, CacheItem>();
  private readonly DEFAULT_TTL = 5 * 60 * 1000; // 5分钟默认缓存时间

  /**
   * 获取缓存数据
   * @param key 缓存键
   * @returns 缓存的数据或null
   */
  get(key: string): any | null {
    const item = this.cache.get(key);

    if (!item) {
      return null;
    }

    // 检查是否过期
    if (Date.now() > item.expiry) {
      this.cache.delete(key);
      return null;
    }

    return item.data;
  }

  /**
   * 设置缓存数据
   * @param key 缓存键
   * @param data 要缓存的数据
   * @param ttl 缓存时间（毫秒），默认5分钟
   */
  set(key: string, data: unknown, ttl: number = this.DEFAULT_TTL): void {
    const item: CacheItem = {
      data,
      timestamp: Date.now(),
      expiry: Date.now() + ttl
    };

    this.cache.set(key, item);
  }

  /**
   * 删除指定缓存
   * @param key 缓存键
   */
  delete(key: string): boolean {
    return this.cache.delete(key);
  }

  /**
   * 根据模式删除缓存
   * @param pattern 匹配模式
   */
  deleteByPattern(pattern: string): number {
    let deletedCount = 0;

    for (const key of this.cache.keys()) {
      if (key.includes(pattern)) {
        this.cache.delete(key);
        deletedCount++;
      }
    }

    return deletedCount;
  }

  /**
   * 清空所有缓存
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * 获取缓存统计信息
   */
  getStats(): {
    total: number;
    expired: number;
    memory: number;
  } {
    const now = Date.now();
    let expired = 0;

    for (const item of this.cache.values()) {
      if (now > item.expiry) {
        expired++;
      }
    }

    return {
      total: this.cache.size,
      expired,
      memory: this.getMemoryUsage()
    };
  }

  /**
   * 清理过期缓存
   */
  cleanup(): number {
    const now = Date.now();
    let cleanedCount = 0;

    for (const [key, item] of this.cache.entries()) {
      if (now > item.expiry) {
        this.cache.delete(key);
        cleanedCount++;
      }
    }

    return cleanedCount;
  }

  /**
   * 估算内存使用量（字节）
   */
  private getMemoryUsage(): number {
    let size = 0;

    for (const [key, item] of this.cache.entries()) {
      size += key.length * 2; // 字符串按UTF-16计算
      size += JSON.stringify(item.data).length * 2;
      size += 16; // timestamp和expiry
    }

    return size;
  }
}

// 创建全局缓存实例
export const apiCache = new APICache();

/**
 * 缓存装饰器工厂
 * @param ttl 缓存时间
 * @param keyGenerator 缓存键生成函数
 */
export function withCache(
  ttl: number = 5 * 60 * 1000,
  keyGenerator?: (...args: any[]) => string
) {
  return function (target: unknown, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      const cacheKey = keyGenerator
        ? keyGenerator(...args)
        : `${propertyName}_${JSON.stringify(args)}`;

      // 尝试从缓存获取
      const cached = apiCache.get(cacheKey);
      if (cached !== null) {
        console.log(`Cache hit: ${cacheKey}`);
        return cached;
      }

      // 执行原方法
      console.log(`Cache miss: ${cacheKey}`);
      const result = await method.apply(this, args);

      // 缓存结果
      apiCache.set(cacheKey, result, ttl);

      return result;
    };
  };
}

/**
 * 预定义的缓存策略
 */
export const CacheStrategies = {
  // 项目数据缓存：5分钟
  PROJECT_DATA: 5 * 60 * 1000,

  // 任务数据缓存：2分钟
  TASK_DATA: 2 * 60 * 1000,

  // AI配置缓存：10分钟
  AI_CONFIG: 10 * 60 * 1000,

  // 用户设置缓存：30分钟
  USER_SETTINGS: 30 * 60 * 1000,

  // 项目组缓存：1小时
  PROJECT_GROUPS: 60 * 60 * 1000,
} as const;