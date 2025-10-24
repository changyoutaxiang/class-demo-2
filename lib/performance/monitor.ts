/**
 * 性能监控工具
 *
 * Week 3 Day 4 优化:
 * - 渲染时间监控
 * - 缓存命中率统计
 * - 性能指标收集
 * - 性能报告生成
 *
 * 使用场景:
 * 1. 开发环境性能调试
 * 2. 生产环境性能监控
 * 3. 性能瓶颈分析
 */

import { QueryClient } from '@tanstack/react-query';

/**
 * 性能指标数据结构
 */
interface PerformanceMetrics {
  // 渲染性能
  renderTimes: number[];
  avgRenderTime: number;
  maxRenderTime: number;
  minRenderTime: number;

  // 缓存性能
  cacheHits: number;
  cacheMisses: number;
  cacheHitRate: number;

  // 网络请求
  networkRequests: number;
  failedRequests: number;
  avgRequestTime: number;

  // 组件性能
  componentMetrics: Map<string, ComponentMetrics>;
}

interface ComponentMetrics {
  name: string;
  renderCount: number;
  totalRenderTime: number;
  avgRenderTime: number;
  maxRenderTime: number;
}

/**
 * 性能监控器类
 *
 * Week 3 Day 8 优化:
 * - 内存泄漏防护（滚动窗口）
 * - 定期清理超时的未完成测量
 */
class PerformanceMonitor {
  private metrics: PerformanceMetrics;
  private renderStartTimes: Map<string, number>;
  private requestStartTimes: Map<string, number>;
  private enabled: boolean;

  // Week 3 Day 8: 内存泄漏防护配置
  private readonly MAX_RENDER_TIMES = 1000; // 最多保留1000次渲染记录
  private readonly MAX_COMPONENT_METRICS = 100; // 最多保留100个组件的指标
  private readonly MEASUREMENT_TIMEOUT = 60000; // 60秒超时
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.metrics = {
      renderTimes: [],
      avgRenderTime: 0,
      maxRenderTime: 0,
      minRenderTime: Infinity,
      cacheHits: 0,
      cacheMisses: 0,
      cacheHitRate: 0,
      networkRequests: 0,
      failedRequests: 0,
      avgRequestTime: 0,
      componentMetrics: new Map(),
    };
    this.renderStartTimes = new Map();
    this.requestStartTimes = new Map();
    this.enabled = process.env.NODE_ENV === 'development';

    // Week 3 Day 8: 启动定期清理
    if (typeof window !== 'undefined' && this.enabled) {
      this.startCleanupInterval();
    }
  }

  /**
   * 启用/禁用监控
   */
  setEnabled(enabled: boolean) {
    this.enabled = enabled;

    // Week 3 Day 8: 启用时启动清理，禁用时停止清理
    if (enabled && typeof window !== 'undefined') {
      this.startCleanupInterval();
    } else {
      this.stopCleanupInterval();
    }
  }

  /**
   * Week 3 Day 8: 启动定期清理
   */
  private startCleanupInterval() {
    // 避免重复启动
    if (this.cleanupInterval) return;

    // 每分钟清理一次超时的测量
    this.cleanupInterval = setInterval(() => {
      this.cleanupStaleMeasurements();
    }, this.MEASUREMENT_TIMEOUT);
  }

  /**
   * Week 3 Day 8: 停止定期清理
   */
  private stopCleanupInterval() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }

  /**
   * Week 3 Day 8: 清理超时的未完成测量
   */
  private cleanupStaleMeasurements() {
    const now = performance.now();

    // 清理超时的渲染测量
    for (const [key, startTime] of this.renderStartTimes.entries()) {
      if (now - startTime > this.MEASUREMENT_TIMEOUT) {
        this.renderStartTimes.delete(key);
        console.warn(`⚠️ [Performance] Cleaned up stale render measurement: ${key}`);
      }
    }

    // 清理超时的请求测量
    for (const [key, startTime] of this.requestStartTimes.entries()) {
      if (now - startTime > this.MEASUREMENT_TIMEOUT) {
        this.requestStartTimes.delete(key);
        console.warn(`⚠️ [Performance] Cleaned up stale request measurement: ${key}`);
      }
    }
  }

  /**
   * Week 3 Day 8: 应用滚动窗口防止 renderTimes 数组无限增长
   */
  private applyRollingWindow() {
    if (this.metrics.renderTimes.length > this.MAX_RENDER_TIMES) {
      // 只保留最近的 MAX_RENDER_TIMES 条记录
      const removed = this.metrics.renderTimes.length - this.MAX_RENDER_TIMES;
      this.metrics.renderTimes = this.metrics.renderTimes.slice(-this.MAX_RENDER_TIMES);

      // 重新计算平均值（基于保留的数据）
      this.metrics.avgRenderTime = this.calculateAverage(this.metrics.renderTimes);

      console.warn(`⚠️ [Performance] Applied rolling window: removed ${removed} oldest render times`);
    }
  }

  /**
   * Week 3 Day 8: 限制 componentMetrics 数量
   */
  private limitComponentMetrics() {
    if (this.metrics.componentMetrics.size > this.MAX_COMPONENT_METRICS) {
      // 按渲染次数排序，移除最少使用的组件
      const sorted = Array.from(this.metrics.componentMetrics.entries())
        .sort((a, b) => a[1].renderCount - b[1].renderCount);

      const toRemove = sorted.slice(0, sorted.length - this.MAX_COMPONENT_METRICS);
      toRemove.forEach(([name]) => {
        this.metrics.componentMetrics.delete(name);
      });

      console.warn(`⚠️ [Performance] Limited component metrics: removed ${toRemove.length} least-used components`);
    }
  }


  /**
   * 开始测量渲染时间
   */
  startRender(componentName: string) {
    if (!this.enabled) return;

    const key = `${componentName}-${Date.now()}`;
    this.renderStartTimes.set(key, performance.now());
    return key;
  }

  /**
   * 结束测量渲染时间
   */
  endRender(key: string, componentName: string) {
    if (!this.enabled || !key) return;

    const startTime = this.renderStartTimes.get(key);
    if (!startTime) return;

    const renderTime = performance.now() - startTime;
    this.renderStartTimes.delete(key);

    // 记录渲染时间
    this.metrics.renderTimes.push(renderTime);
    this.metrics.maxRenderTime = Math.max(this.metrics.maxRenderTime, renderTime);
    this.metrics.minRenderTime = Math.min(this.metrics.minRenderTime, renderTime);
    this.metrics.avgRenderTime = this.calculateAverage(this.metrics.renderTimes);

    // 记录组件指标
    const componentMetrics = this.metrics.componentMetrics.get(componentName) || {
      name: componentName,
      renderCount: 0,
      totalRenderTime: 0,
      avgRenderTime: 0,
      maxRenderTime: 0,
    };

    componentMetrics.renderCount++;
    componentMetrics.totalRenderTime += renderTime;
    componentMetrics.avgRenderTime =
      componentMetrics.totalRenderTime / componentMetrics.renderCount;
    componentMetrics.maxRenderTime = Math.max(
      componentMetrics.maxRenderTime,
      renderTime
    );

    this.metrics.componentMetrics.set(componentName, componentMetrics);

    // Week 3 Day 8: 应用内存防护
    this.applyRollingWindow();
    this.limitComponentMetrics();

    // 渲染时间警告 (>16ms 可能影响 60fps)
    if (renderTime > 16) {
      console.warn(
        `⚠️ [Performance] ${componentName} render took ${renderTime.toFixed(2)}ms (>16ms threshold)`
      );
    }
  }

  /**
   * 记录缓存命中
   */
  recordCacheHit() {
    if (!this.enabled) return;
    this.metrics.cacheHits++;
    this.updateCacheHitRate();
  }

  /**
   * 记录缓存未命中
   */
  recordCacheMiss() {
    if (!this.enabled) return;
    this.metrics.cacheMisses++;
    this.updateCacheHitRate();
  }

  /**
   * 开始测量网络请求
   */
  startRequest(url: string) {
    if (!this.enabled) return;

    const key = `${url}-${Date.now()}`;
    this.requestStartTimes.set(key, performance.now());
    this.metrics.networkRequests++;
    return key;
  }

  /**
   * 结束测量网络请求
   */
  endRequest(key: string, success: boolean = true) {
    if (!this.enabled || !key) return;

    const startTime = this.requestStartTimes.get(key);
    if (!startTime) return;

    const requestTime = performance.now() - startTime;
    this.requestStartTimes.delete(key);

    if (!success) {
      this.metrics.failedRequests++;
    }

    // 更新平均请求时间
    const totalRequests = this.metrics.networkRequests;
    this.metrics.avgRequestTime =
      (this.metrics.avgRequestTime * (totalRequests - 1) + requestTime) /
      totalRequests;

    // 慢请求警告 (>1s)
    if (requestTime > 1000) {
      console.warn(
        `⚠️ [Performance] Request took ${requestTime.toFixed(0)}ms (>1s threshold)`
      );
    }
  }

  /**
   * 更新缓存命中率
   */
  private updateCacheHitRate() {
    const total = this.metrics.cacheHits + this.metrics.cacheMisses;
    this.metrics.cacheHitRate = total > 0 ? this.metrics.cacheHits / total : 0;
  }

  /**
   * 计算平均值
   */
  private calculateAverage(values: number[]): number {
    if (values.length === 0) return 0;
    return values.reduce((sum, val) => sum + val, 0) / values.length;
  }

  /**
   * 获取性能指标
   * Week 3 Day 6 优化说明:
   * - 深拷贝所有数据，确保外部无法修改内部状态
   * - 拷贝开销 <1ms，在实际使用场景中可忽略不计
   * - 优先保证数据安全性，而非极致性能优化
   *
   * ⚠️ 移除了缓存机制的原因:
   * 1. 数据频繁变化，缓存几乎永远不会命中
   * 2. 缓存返回共享引用会导致状态隔离问题
   * 3. 深拷贝的性能开销在实际使用中可忽略（<1ms）
   */
  getMetrics(): PerformanceMetrics {
    // ✅ 深拷贝 renderTimes 数组
    const renderTimesCopy = [...this.metrics.renderTimes];

    // ✅ 深拷贝 componentMetrics Map
    const componentMetricsCopy = new Map<string, ComponentMetrics>();
    for (const [key, value] of this.metrics.componentMetrics) {
      componentMetricsCopy.set(key, { ...value });
    }

    // ✅ 返回完全隔离的新对象
    return {
      renderTimes: renderTimesCopy,
      avgRenderTime: this.metrics.avgRenderTime,
      maxRenderTime: this.metrics.maxRenderTime,
      minRenderTime: this.metrics.minRenderTime,
      cacheHits: this.metrics.cacheHits,
      cacheMisses: this.metrics.cacheMisses,
      cacheHitRate: this.metrics.cacheHitRate,
      networkRequests: this.metrics.networkRequests,
      failedRequests: this.metrics.failedRequests,
      avgRequestTime: this.metrics.avgRequestTime,
      componentMetrics: componentMetricsCopy,
    };
  }

  /**
   * 获取组件性能排名
   */
  getTopSlowComponents(limit: number = 10): ComponentMetrics[] {
    return Array.from(this.metrics.componentMetrics.values())
      .sort((a, b) => b.avgRenderTime - a.avgRenderTime)
      .slice(0, limit);
  }

  /**
   * 生成性能报告
   */
  generateReport(): string {
    const m = this.metrics;
    const topSlow = this.getTopSlowComponents(5);

    return `
🔍 性能监控报告
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📊 渲染性能
  • 平均渲染时间: ${m.avgRenderTime.toFixed(2)}ms
  • 最长渲染时间: ${m.maxRenderTime.toFixed(2)}ms
  • 最短渲染时间: ${m.minRenderTime === Infinity ? 'N/A' : m.minRenderTime.toFixed(2) + 'ms'}
  • 总渲染次数: ${m.renderTimes.length}

💾 缓存性能
  • 缓存命中率: ${(m.cacheHitRate * 100).toFixed(1)}%
  • 缓存命中: ${m.cacheHits} 次
  • 缓存未命中: ${m.cacheMisses} 次

🌐 网络性能
  • 总请求次数: ${m.networkRequests}
  • 失败请求: ${m.failedRequests}
  • 平均请求时间: ${m.avgRequestTime.toFixed(0)}ms
  • 请求成功率: ${m.networkRequests > 0 ? ((1 - m.failedRequests / m.networkRequests) * 100).toFixed(1) : '100.0'}%

🐌 最慢组件 Top 5
${topSlow.map((c, i) => `  ${i + 1}. ${c.name}
     平均: ${c.avgRenderTime.toFixed(2)}ms
     最长: ${c.maxRenderTime.toFixed(2)}ms
     渲染次数: ${c.renderCount}
`).join('')}

💡 性能建议
${this.getPerformanceSuggestions().map(s => `  • ${s}`).join('\n')}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    `.trim();
  }

  /**
   * 获取性能建议
   */
  private getPerformanceSuggestions(): string[] {
    const suggestions: string[] = [];
    const m = this.metrics;

    if (m.avgRenderTime > 16) {
      suggestions.push('平均渲染时间超过 16ms，考虑使用 React.memo 或 useMemo 优化');
    }

    if (m.cacheHitRate < 0.7) {
      suggestions.push(
        `缓存命中率较低 (${(m.cacheHitRate * 100).toFixed(1)}%)，考虑增加 staleTime`
      );
    }

    if (m.failedRequests / m.networkRequests > 0.1) {
      suggestions.push('请求失败率较高，检查网络连接和 API 稳定性');
    }

    if (m.avgRequestTime > 500) {
      suggestions.push('平均请求时间较长，考虑优化 API 性能或使用缓存');
    }

    const slowComponents = this.getTopSlowComponents(3);
    if (slowComponents.length > 0 && slowComponents[0].avgRenderTime > 20) {
      suggestions.push(
        `组件 ${slowComponents[0].name} 渲染较慢，考虑性能优化`
      );
    }

    if (suggestions.length === 0) {
      suggestions.push('性能表现良好，无明显瓶颈 ✅');
    }

    return suggestions;
  }

  /**
   * 重置所有指标
   */
  reset() {
    this.metrics = {
      renderTimes: [],
      avgRenderTime: 0,
      maxRenderTime: 0,
      minRenderTime: Infinity,
      cacheHits: 0,
      cacheMisses: 0,
      cacheHitRate: 0,
      networkRequests: 0,
      failedRequests: 0,
      avgRequestTime: 0,
      componentMetrics: new Map(),
    };
    this.renderStartTimes.clear();
    this.requestStartTimes.clear();
  }

  /**
   * 打印性能报告到控制台
   */
  printReport() {
    console.log(this.generateReport());
  }

  /**
   * 导出性能数据为 JSON
   */
  exportJSON(): string {
    return JSON.stringify(
      {
        ...this.metrics,
        componentMetrics: Array.from(this.metrics.componentMetrics.values()),
      },
      null,
      2
    );
  }
}

// 单例实例 - 惰性初始化，只在客户端创建
let performanceMonitorInstance: PerformanceMonitor | null = null;

function getPerformanceMonitor(): PerformanceMonitor {
  // 客户端：惰性创建单例
  if (typeof window !== 'undefined' && !performanceMonitorInstance) {
    performanceMonitorInstance = new PerformanceMonitor();
  }

  // 如果是服务端或实例还未创建，返回空壳对象
  if (!performanceMonitorInstance) {
    return {
      setEnabled: () => {},
      startRender: () => null,
      endRender: () => {},
      startRequest: () => null,
      endRequest: () => {},
      recordCacheHit: () => {},
      recordCacheMiss: () => {},
      getMetrics: () => ({
        renderTimes: [],
        avgRenderTime: 0,
        maxRenderTime: 0,
        minRenderTime: Infinity,
        cacheHits: 0,
        cacheMisses: 0,
        cacheHitRate: 0,
        networkRequests: 0,
        failedRequests: 0,
        avgRequestTime: 0,
        componentMetrics: new Map(),
      }),
      generateReport: () => '',
      printReport: () => {},
      reset: () => {},
      exportJSON: () => '{}',
      getTopSlowComponents: () => [],
      cleanup: () => {},
    } as unknown as PerformanceMonitor;
  }

  return performanceMonitorInstance;
}

// 使用 Proxy 实现完全惰性的单例访问
export const performanceMonitor = new Proxy({} as PerformanceMonitor, {
  get(_target, prop) {
    const instance = getPerformanceMonitor();
    const value = instance[prop as keyof PerformanceMonitor];
    // 如果是函数，绑定正确的 this 上下文
    if (typeof value === 'function') {
      return value.bind(instance);
    }
    return value;
  },
  set(_target, prop, value) {
    const instance = getPerformanceMonitor();
    (instance as any)[prop] = value;
    return true;
  },
});

/**
 * TanStack Query 缓存监控插件
 */
export function createCacheMonitorPlugin(queryClient: QueryClient) {
  const cache = queryClient.getQueryCache();

  // 监听查询成功
  cache.subscribe((event) => {
    if (!event) return;

    // ✅ Fix: 更准确的缓存命中率判断
    if (event.type === 'updated') {
      const query = event.query;

      // 检查 fetchStatus 判断是否为网络请求
      if (query.state.fetchStatus === 'fetching') {
        // 正在发起网络请求
        performanceMonitor.recordCacheMiss();
      } else if (query.state.status === 'success' && event.action.type === 'success') {
        // 从缓存成功读取
        performanceMonitor.recordCacheHit();
      } else if (event.action.type === 'error') {
        // 请求失败
        performanceMonitor.recordCacheMiss();
      }
    }
  });
}

/**
 * 性能监控装饰器
 * 用于监控异步函数执行时间
 */
export function measureAsync<T extends (...args: any[]) => Promise<any>>(
  fn: T,
  name: string
): T {
  return (async (...args: any[]) => {
    const key = performanceMonitor.startRequest(name);
    try {
      const result = await fn(...args);
      if (key) {
        performanceMonitor.endRequest(key, true);
      }
      return result;
    } catch (error) {
      if (key) {
        performanceMonitor.endRequest(key, false);
      }
      throw error;
    }
  }) as T;
}

/**
 * 全局性能监控初始化
 * 在应用启动时调用
 */
export function initPerformanceMonitoring(options?: {
  enabled?: boolean;
  autoReport?: boolean;
  reportInterval?: number;
  registerUnloadListener?: boolean;
}) {
  const {
    enabled = process.env.NODE_ENV === 'development',
    autoReport = false,
    reportInterval = 60000,
    registerUnloadListener = process.env.NODE_ENV === 'development',
  } = options || {};

  performanceMonitor.setEnabled(enabled);

  if (enabled && autoReport) {
    setInterval(() => {
      performanceMonitor.printReport();
    }, reportInterval);
  }

  // 在卸载时打印最终报告
  if (typeof window !== 'undefined' && enabled && registerUnloadListener) {
    const handleBeforeUnload = () => {
      console.log('📊 最终性能报告:');
      performanceMonitor.printReport();
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }
}
