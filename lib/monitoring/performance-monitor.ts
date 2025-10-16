/**
 * 性能监控系统
 * 跟踪 API 性能、缓存效率、数据库查询性能等
 */

// =====================================================
// 类型定义
// =====================================================

interface PerformanceMetric {
  timestamp: number;
  endpoint: string;
  path?: string; // 添加可选的 path 属性
  method: string;
  duration: number;
  statusCode: number;
  userId?: string;
  cacheHit: boolean;
  error?: string;
}

interface AggregatedMetrics {
  endpoint: string;
  totalRequests: number;
  avgDuration: number;
  minDuration: number;
  maxDuration: number;
  p50Duration: number;
  p95Duration: number;
  p99Duration: number;
  successRate: number;
  cacheHitRate: number;
  errorRate: number;
  errors: Array<{ error: string; count: number }>;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
interface CacheMetrics {
  cacheName: string;
  size: number;
  hitRate: number;
  hits: number;
  misses: number;
  evictions: number;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
interface DatabaseMetrics {
  queryCount: number;
  avgQueryTime: number;
  slowQueries: Array<{
    query: string;
    duration: number;
    timestamp: number;
  }>;
}

// =====================================================
// 性能监控器类
// =====================================================

class PerformanceMonitor {
  private metrics: PerformanceMetric[] = [];
  private maxMetricsSize = 10000; // 最多保存 10000 条记录
  private slowQueryThreshold = 500; // 慢查询阈值：500ms
  private enabled = true;

  /**
   * 记录一次 API 请求
   */
  recordRequest(metric: PerformanceMetric): void {
    if (!this.enabled) return;

    this.metrics.push(metric);

    // 保持数组大小在限制内
    if (this.metrics.length > this.maxMetricsSize) {
      this.metrics.shift(); // 移除最旧的记录
    }

    // 打印慢请求警告
    if (metric.duration > this.slowQueryThreshold) {
      console.warn(
        `[Performance] 慢请求: ${metric.method} ${metric.endpoint} - ${metric.duration.toFixed(2)}ms`
      );
    }

    // 打印错误
    if (metric.error) {
      console.error(
        `[Performance] 请求错误: ${metric.method} ${metric.endpoint} - ${metric.error}`
      );
    }
  }

  /**
   * 获取指定端点的聚合指标
   */
  getAggregatedMetrics(endpoint?: string): AggregatedMetrics[] {
    const filteredMetrics = endpoint
      ? this.metrics.filter(m => m.endpoint === endpoint)
      : this.metrics;

    // 按端点分组
    const grouped = new Map<string, PerformanceMetric[]>();

    filteredMetrics.forEach(metric => {
      const key = metric.endpoint;
      if (!grouped.has(key)) {
        grouped.set(key, []);
      }
      grouped.get(key)!.push(metric);
    });

    // 计算聚合指标
    const aggregated: AggregatedMetrics[] = [];

    grouped.forEach((metrics, endpoint) => {
      const durations = metrics.map(m => m.duration).sort((a, b) => a - b);
      const successCount = metrics.filter(m => m.statusCode >= 200 && m.statusCode < 400).length;
      const cacheHitCount = metrics.filter(m => m.cacheHit).length;
      const errorCount = metrics.filter(m => m.error).length;

      // 计算百分位数
      const p50 = durations[Math.floor(durations.length * 0.5)] || 0;
      const p95 = durations[Math.floor(durations.length * 0.95)] || 0;
      const p99 = durations[Math.floor(durations.length * 0.99)] || 0;

      // 统计错误类型
      const errorMap = new Map<string, number>();
      metrics.forEach(m => {
        if (m.error) {
          errorMap.set(m.error, (errorMap.get(m.error) || 0) + 1);
        }
      });

      const errors = Array.from(errorMap.entries())
        .map(([error, count]) => ({ error, count }))
        .sort((a, b) => b.count - a.count);

      aggregated.push({
        endpoint,
        totalRequests: metrics.length,
        avgDuration: durations.reduce((a, b) => a + b, 0) / durations.length,
        minDuration: Math.min(...durations),
        maxDuration: Math.max(...durations),
        p50Duration: p50,
        p95Duration: p95,
        p99Duration: p99,
        successRate: (successCount / metrics.length) * 100,
        cacheHitRate: (cacheHitCount / metrics.length) * 100,
        errorRate: (errorCount / metrics.length) * 100,
        errors,
      });
    });

    // 按总请求数排序
    return aggregated.sort((a, b) => b.totalRequests - a.totalRequests);
  }

  /**
   * 获取最近的慢请求
   */
  getSlowRequests(limit = 10): PerformanceMetric[] {
    return this.metrics
      .filter(m => m.duration > this.slowQueryThreshold)
      .sort((a, b) => b.duration - a.duration)
      .slice(0, limit);
  }

  /**
   * 获取最近的错误请求
   */
  getErrorRequests(limit = 10): PerformanceMetric[] {
    return this.metrics
      .filter(m => m.error)
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit);
  }

  /**
   * 获取性能健康度评分（0-100）
   */
  getHealthScore(): {
    score: number;
    factors: {
      avgResponseTime: { value: number; score: number };
      successRate: { value: number; score: number };
      cacheHitRate: { value: number; score: number };
      errorRate: { value: number; score: number };
    };
  } {
    if (this.metrics.length === 0) {
      return {
        score: 100,
        factors: {
          avgResponseTime: { value: 0, score: 100 },
          successRate: { value: 100, score: 100 },
          cacheHitRate: { value: 0, score: 100 },
          errorRate: { value: 0, score: 100 },
        },
      };
    }

    const recentMetrics = this.metrics.slice(-1000); // 最近 1000 条

    // 计算各项指标
    const avgResponseTime = recentMetrics.reduce((sum, m) => sum + m.duration, 0) / recentMetrics.length;
    const successCount = recentMetrics.filter(m => m.statusCode >= 200 && m.statusCode < 400).length;
    const cacheHitCount = recentMetrics.filter(m => m.cacheHit).length;
    const errorCount = recentMetrics.filter(m => m.error).length;

    const successRate = (successCount / recentMetrics.length) * 100;
    const cacheHitRate = (cacheHitCount / recentMetrics.length) * 100;
    const errorRate = (errorCount / recentMetrics.length) * 100;

    // 计算各项得分（0-100）
    const responseTimeScore = Math.max(0, 100 - avgResponseTime / 10); // <0ms=100, >1000ms=0
    const successRateScore = successRate; // 直接使用成功率
    const cacheHitRateScore = cacheHitRate; // 直接使用缓存命中率
    const errorRateScore = Math.max(0, 100 - errorRate * 10); // 0%=100, >10%=0

    // 加权平均（响应时间和成功率权重更高）
    const score =
      responseTimeScore * 0.35 +
      successRateScore * 0.35 +
      cacheHitRateScore * 0.15 +
      errorRateScore * 0.15;

    return {
      score: Math.round(score),
      factors: {
        avgResponseTime: { value: Math.round(avgResponseTime), score: Math.round(responseTimeScore) },
        successRate: { value: Math.round(successRate), score: Math.round(successRateScore) },
        cacheHitRate: { value: Math.round(cacheHitRate), score: Math.round(cacheHitRateScore) },
        errorRate: { value: Math.round(errorRate), score: Math.round(errorRateScore) },
      },
    };
  }

  /**
   * 生成性能报告
   */
  generateReport(): string {
    const aggregated = this.getAggregatedMetrics();
    const health = this.getHealthScore();
    const slowRequests = this.getSlowRequests(5);
    const errorRequests = this.getErrorRequests(5);

    let report = '# 性能监控报告\n\n';

    // 健康度评分
    report += '## 🏥 系统健康度\n\n';
    report += `**总体评分**: ${health.score}/100\n\n`;
    report += `- 平均响应时间: ${health.factors.avgResponseTime.value}ms (得分: ${health.factors.avgResponseTime.score}/100)\n`;
    report += `- 成功率: ${health.factors.successRate.value}% (得分: ${health.factors.successRate.score}/100)\n`;
    report += `- 缓存命中率: ${health.factors.cacheHitRate.value}% (得分: ${health.factors.cacheHitRate.score}/100)\n`;
    report += `- 错误率: ${health.factors.errorRate.value}% (得分: ${health.factors.errorRate.score}/100)\n\n`;

    // API 端点性能
    report += '## 📊 API 端点性能\n\n';
    report += '| 端点 | 请求数 | 平均响应 | P95 | P99 | 成功率 | 缓存命中 |\n';
    report += '|------|--------|----------|-----|-----|--------|----------|\n';

    aggregated.slice(0, 10).forEach(metrics => {
      report += `| ${metrics.endpoint} | ${metrics.totalRequests} | ${metrics.avgDuration.toFixed(0)}ms | ${metrics.p95Duration.toFixed(0)}ms | ${metrics.p99Duration.toFixed(0)}ms | ${metrics.successRate.toFixed(1)}% | ${metrics.cacheHitRate.toFixed(1)}% |\n`;
    });

    // 慢请求
    if (slowRequests.length > 0) {
      report += '\n## 🐌 最慢请求 (Top 5)\n\n';
      report += '| 端点 | 方法 | 响应时间 | 时间戳 |\n';
      report += '|------|------|----------|--------|\n';

      slowRequests.forEach(req => {
        const date = new Date(req.timestamp).toLocaleString('zh-CN');
        report += `| ${req.endpoint} | ${req.method} | ${req.duration.toFixed(0)}ms | ${date} |\n`;
      });
    }

    // 错误请求
    if (errorRequests.length > 0) {
      report += '\n## ❌ 最近错误 (Top 5)\n\n';
      report += '| 端点 | 方法 | 错误信息 | 时间戳 |\n';
      report += '|------|------|----------|--------|\n';

      errorRequests.forEach(req => {
        const date = new Date(req.timestamp).toLocaleString('zh-CN');
        report += `| ${req.endpoint} | ${req.method} | ${req.error} | ${date} |\n`;
      });
    }

    report += '\n---\n';
    report += `生成时间: ${new Date().toLocaleString('zh-CN')}\n`;
    report += `总记录数: ${this.metrics.length}\n`;

    return report;
  }

  /**
   * 清除所有指标
   */
  clear(): void {
    this.metrics = [];
    console.log('[Performance] 性能指标已清除');
  }

  /**
   * 启用/禁用监控
   */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    console.log(`[Performance] 性能监控${enabled ? '已启用' : '已禁用'}`);
  }

  /**
   * 设置慢查询阈值
   */
  setSlowQueryThreshold(threshold: number): void {
    this.slowQueryThreshold = threshold;
    console.log(`[Performance] 慢查询阈值已设置为 ${threshold}ms`);
  }
}

// =====================================================
// 单例实例
// =====================================================

export const performanceMonitor = new PerformanceMonitor();

// =====================================================
// 辅助函数
// =====================================================

/**
 * 测量函数执行时间
 */
export async function measurePerformance<T>(
  fn: () => Promise<T>,
  context: {
    endpoint: string;
    method: string;
    userId?: string;
  }
): Promise<T> {
  const startTime = performance.now();
  let cacheHit = false;
  let statusCode = 200;
  let error: string | undefined;

  try {
    const result = await fn();

    // 检查响应中是否有缓存标识
    if (typeof result === 'object' && result !== null) {
      const response = result as any;
      if (response.headers?.['x-cache'] === 'HIT') {
        cacheHit = true;
      }
      if (response.status) {
        statusCode = response.status;
      }
    }

    return result;
  } catch (err) {
    statusCode = 500;
    error = err instanceof Error ? err.message : String(err);
    throw err;
  } finally {
    const duration = performance.now() - startTime;

    performanceMonitor.recordRequest({
      timestamp: Date.now(),
      endpoint: context.endpoint,
      method: context.method,
      duration,
      statusCode,
      userId: context.userId,
      cacheHit,
      error,
    });
  }
}

/**
 * API 路由包装器（自动测量性能）
 */
export function withPerformanceMonitoring(
  handler: (req: any, res: any) => Promise<Response>
): (req: any, res: any) => Promise<Response> {
  return async (req: any, res: any) => {
    const url = new URL(req.url);
    const endpoint = url.pathname;
    const method = req.method;

    return measurePerformance(
      () => handler(req, res),
      { endpoint, method }
    );
  };
}

// =====================================================
// 性能报告生成器
// =====================================================

/**
 * 生成并保存性能报告
 */
export async function generatePerformanceReport(
  outputPath?: string
): Promise<string> {
  const report = performanceMonitor.generateReport();

  if (outputPath) {
    const fs = await import('fs/promises');
    await fs.writeFile(outputPath, report, 'utf-8');
    console.log(`[Performance] 报告已保存到 ${outputPath}`);
  }

  return report;
}

/**
 * 定期生成性能报告
 */
export function startPeriodicReporting(
  intervalMinutes = 60,
  outputPath?: string
): NodeJS.Timeout {
  console.log(`[Performance] 启动定期报告 (每 ${intervalMinutes} 分钟)`);

  return setInterval(async () => {
    try {
      await generatePerformanceReport(outputPath);
    } catch (error) {
      console.error('[Performance] 生成报告失败:', error);
    }
  }, intervalMinutes * 60 * 1000);
}

/**
 * 停止定期报告
 */
export function stopPeriodicReporting(intervalId: NodeJS.Timeout): void {
  clearInterval(intervalId);
  console.log('[Performance] 停止定期报告');
}
