/**
 * 性能优化的全局状态管理
 * 提供智能缓存、状态持久化、内存优化
 */

import { create } from 'zustand';
import { persist, subscribeWithSelector } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';

// 缓存条目接口
interface CacheItem<T = any> {
  data: T;
  timestamp: number;
  expiry: number;
  accessCount: number;
  lastAccess: number;
}

// 性能指标接口
interface PerformanceMetrics {
  pageLoadTime: number;
  apiResponseTimes: Record<string, number>;
  renderTimes: Record<string, number>;
  memoryUsage: number;
  cacheHitRate: number;
}

// Store接口定义
interface PerformanceStore {
  // 数据缓存
  projectsCache: Map<string, CacheItem>;
  tasksCache: Map<string, CacheItem>;
  aiConfigCache: Map<string, CacheItem>;
  lastUpdate: Map<string, number>;

  // 索引签名,用于动态访问缓存
  [key: string]: any;

  // 性能指标
  metrics: PerformanceMetrics;
  isOptimizedMode: boolean;

  // 缓存操作
  getCachedData: <T>(key: string, category: 'projects' | 'tasks' | 'aiConfig') => T | null;
  setCachedData: <T>(key: string, data: T, category: 'projects' | 'tasks' | 'aiConfig', ttl?: number) => void;
  invalidateCache: (pattern: string) => void;
  clearExpiredCache: () => number;

  // 性能监控
  recordPageLoadTime: (time: number) => void;
  recordApiResponseTime: (endpoint: string, time: number) => void;
  recordRenderTime: (component: string, time: number) => void;
  updateMemoryUsage: (usage: number) => void;

  // 优化控制
  enableOptimizedMode: () => void;
  disableOptimizedMode: () => void;

  // 统计信息
  getCacheStats: () => {
    totalEntries: number;
    hitRate: number;
    memoryUsage: number;
    expiredEntries: number;
  };
}

// 默认TTL配置
const DEFAULT_TTLS = {
  projects: 5 * 60 * 1000, // 5分钟
  tasks: 2 * 60 * 1000,    // 2分钟
  aiConfig: 10 * 60 * 1000, // 10分钟
} as const;

// 创建性能优化Store
export const usePerformanceStore = create<PerformanceStore>()(
  persist(
    subscribeWithSelector(
      immer((set, get) => ({
        // 初始状态
        projectsCache: new Map(),
        tasksCache: new Map(),
        aiConfigCache: new Map(),
        lastUpdate: new Map(),

        metrics: {
          pageLoadTime: 0,
          apiResponseTimes: {},
          renderTimes: {},
          memoryUsage: 0,
          cacheHitRate: 0,
        },

        isOptimizedMode: true,

        // 获取缓存数据
        getCachedData: <T>(key: string, category: 'projects' | 'tasks' | 'aiConfig'): T | null => {
          const cacheMap = get()[`${category}Cache`] as Map<string, CacheItem>;
          const cached = cacheMap.get(key);

          if (!cached) {
            return null;
          }

          // 检查是否过期
          const now = Date.now();
          if (now > cached.expiry) {
            cacheMap.delete(key);
            return null;
          }

          // 更新访问信息
          set(state => {
            const cache = state[`${category}Cache`] as Map<string, CacheItem>;
            const item = cache.get(key);
            if (item) {
              item.accessCount++;
              item.lastAccess = now;
            }
          });

          console.log(`Cache hit: ${category}/${key}`);
          return cached.data;
        },

        // 设置缓存数据
        setCachedData: <T>(
          key: string,
          data: T,
          category: 'projects' | 'tasks' | 'aiConfig',
          ttl?: number
        ) => {
          const defaultTtl = DEFAULT_TTLS[category];
          const cacheTtl = ttl || defaultTtl;
          const now = Date.now();

          set(state => {
            const cacheMap = state[`${category}Cache`] as Map<string, CacheItem>;
            cacheMap.set(key, {
              data,
              timestamp: now,
              expiry: now + cacheTtl,
              accessCount: 1,
              lastAccess: now,
            });

            state.lastUpdate.set(`${category}/${key}`, now);
          });

          console.log(`Cache set: ${category}/${key}, TTL: ${cacheTtl}ms`);
        },

        // 根据模式失效缓存
        invalidateCache: (pattern: string) => {
          set(state => {
            let deletedCount = 0;

            // 检查所有缓存类别
            ['projectsCache', 'tasksCache', 'aiConfigCache'].forEach(cacheName => {
              const cache = state[cacheName] as Map<string, CacheItem>;
              for (const key of cache.keys()) {
                if (key.includes(pattern)) {
                  cache.delete(key);
                  state.lastUpdate.delete(`${cacheName.replace('Cache', '')}/${key}`);
                  deletedCount++;
                }
              }
            });

            console.log(`Cache invalidated: ${deletedCount} entries for pattern "${pattern}"`);
          });
        },

        // 清理过期缓存
        clearExpiredCache: () => {
          const now = Date.now();
          let clearedCount = 0;

          set(state => {
            ['projectsCache', 'tasksCache', 'aiConfigCache'].forEach(cacheName => {
              const cache = state[cacheName] as Map<string, CacheItem>;
              for (const [key, item] of cache.entries()) {
                if (now > item.expiry) {
                  cache.delete(key);
                  state.lastUpdate.delete(`${cacheName.replace('Cache', '')}/${key}`);
                  clearedCount++;
                }
              }
            });
          });

          if (clearedCount > 0) {
            console.log(`Cleared ${clearedCount} expired cache entries`);
          }

          return clearedCount;
        },

        // 记录页面加载时间
        recordPageLoadTime: (time: number) => {
          set(state => {
            state.metrics.pageLoadTime = time;
          });
        },

        // 记录API响应时间
        recordApiResponseTime: (endpoint: string, time: number) => {
          set(state => {
            state.metrics.apiResponseTimes[endpoint] = time;
          });
        },

        // 记录组件渲染时间
        recordRenderTime: (component: string, time: number) => {
          set(state => {
            state.metrics.renderTimes[component] = time;
          });
        },

        // 更新内存使用情况
        updateMemoryUsage: (usage: number) => {
          set(state => {
            state.metrics.memoryUsage = usage;
          });
        },

        // 启用优化模式
        enableOptimizedMode: () => {
          set(state => {
            state.isOptimizedMode = true;
          });
          console.log('Optimized mode enabled');
        },

        // 禁用优化模式
        disableOptimizedMode: () => {
          set(state => {
            state.isOptimizedMode = false;
          });
          console.log('Optimized mode disabled');
        },

        // 获取缓存统计
        getCacheStats: () => {
          const state = get();
          let totalEntries = 0;
          let expiredEntries = 0;
          let totalMemory = 0;
          const now = Date.now();

          ['projectsCache', 'tasksCache', 'aiConfigCache'].forEach(cacheName => {
            const cache = state[cacheName] as Map<string, CacheItem>;
            totalEntries += cache.size;

            for (const [key, item] of cache.entries()) {
              if (now > item.expiry) {
                expiredEntries++;
              }

              // 估算内存使用
              totalMemory += JSON.stringify(item.data).length * 2; // UTF-16
              totalMemory += key.length * 2;
              totalMemory += 64; // 元数据
            }
          });

          return {
            totalEntries,
            hitRate: state.metrics.cacheHitRate,
            memoryUsage: totalMemory,
            expiredEntries,
          };
        },
      }))
    ),
    {
      name: 'performance-store',
      // 只持久化必要数据，避免Map序列化问题
      partialize: (state) => ({
        metrics: state.metrics,
        isOptimizedMode: state.isOptimizedMode,
        lastUpdate: Array.from(state.lastUpdate.entries()),
      }),
      // 使用 storage 选项自定义序列化
      storage: {
        getItem: (name: string) => {
          const str = localStorage.getItem(name);
          if (!str) return null;
          const data = JSON.parse(str);
          // 重建 Map 对象
          if (data.state) {
            data.state.lastUpdate = new Map(data.state.lastUpdate || []);
            data.state.projectsCache = new Map();
            data.state.tasksCache = new Map();
            data.state.aiConfigCache = new Map();
          }
          return data;
        },
        setItem: (name: string, value: unknown) => {
          const str = JSON.stringify(value);
          localStorage.setItem(name, str);
        },
        removeItem: (name: string) => localStorage.removeItem(name),
      },
    }
  )
);

// 性能监控Hook
export const usePerformanceMonitor = () => {
  const store = usePerformanceStore();

  // 页面性能监控
  const measurePageLoad = (pageName: string) => {
    if (typeof window === 'undefined') return;

    const observer = new PerformanceObserver((list) => {
      const entries = list.getEntries();
      entries.forEach((entry) => {
        if (entry.entryType === 'navigation') {
          // 使用 PerformanceNavigationTiming 类型
          const navEntry = entry as PerformanceNavigationTiming;
          const loadTime = navEntry.loadEventEnd - navEntry.fetchStart;
          store.recordPageLoadTime(loadTime);
          console.log(`Page load time for ${pageName}: ${loadTime}ms`);
        }
      });
    });

    observer.observe({ entryTypes: ['navigation'] });
  };

  // API性能监控
  const measureApiCall = async <T>(
    endpoint: string,
    apiCall: () => Promise<T>
  ): Promise<T> => {
    const startTime = performance.now();

    try {
      const result = await apiCall();
      const endTime = performance.now();
      const duration = endTime - startTime;

      store.recordApiResponseTime(endpoint, duration);
      console.log(`API call ${endpoint}: ${duration}ms`);

      return result;
    } catch (error) {
      const endTime = performance.now();
      const duration = endTime - startTime;
      store.recordApiResponseTime(`${endpoint}_error`, duration);
      throw error;
    }
  };

  // 组件渲染性能监控
  const measureRender = (componentName: string, renderFn: () => void) => {
    const startTime = performance.now();
    renderFn();
    const endTime = performance.now();
    const duration = endTime - startTime;

    store.recordRenderTime(componentName, duration);
    if (duration > 16) { // 超过一帧的时间
      console.warn(`Slow render detected for ${componentName}: ${duration}ms`);
    }
  };

  return {
    measurePageLoad,
    measureApiCall,
    measureRender,
    getCacheStats: store.getCacheStats,
  };
};

// 自动清理过期缓存（每5分钟执行一次）
if (typeof window !== 'undefined') {
  setInterval(() => {
    const store = usePerformanceStore.getState();
    store.clearExpiredCache();
  }, 5 * 60 * 1000);
}

// 自动内存监控（每30秒执行一次）
if (typeof window !== 'undefined' && 'memory' in performance) {
  setInterval(() => {
    const store = usePerformanceStore.getState();
    const memInfo = (performance as any).memory;
    if (memInfo && typeof memInfo === 'object' && 'usedJSHeapSize' in memInfo) {
      store.updateMemoryUsage(memInfo.usedJSHeapSize);
    }
  }, 30 * 1000);
}