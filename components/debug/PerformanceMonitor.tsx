/**
 * 性能监控仪表板
 * 实时显示应用性能指标，帮助开发者识别性能问题
 */

"use client";

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import {
  Activity,
  Cpu,
  HardDrive,
  Network,
  Clock,
  Zap,
  RefreshCw,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  AlertTriangle,
  CheckCircle
} from 'lucide-react';
import { usePerformanceStore, usePerformanceMonitor } from '@/store/performance-store';

interface PerformanceMetrics {
  // 页面性能
  pageLoadTime: number;
  firstContentfulPaint: number;
  largestContentfulPaint: number;
  cumulativeLayoutShift: number;

  // 运行时性能
  memoryUsage: {
    used: number;
    total: number;
    limit: number;
  };

  // 网络性能
  networkRequests: {
    total: number;
    failed: number;
    avgResponseTime: number;
  };

  // 缓存性能
  cacheStats: {
    hitRate: number;
    totalEntries: number;
    memoryUsage: number;
  };
}

export function PerformanceMonitor() {
  const performanceStore = usePerformanceStore();
  const { getCacheStats } = usePerformanceMonitor();

  const [metrics, setMetrics] = useState<PerformanceMetrics>({
    pageLoadTime: 0,
    firstContentfulPaint: 0,
    largestContentfulPaint: 0,
    cumulativeLayoutShift: 0,
    memoryUsage: { used: 0, total: 0, limit: 0 },
    networkRequests: { total: 0, failed: 0, avgResponseTime: 0 },
    cacheStats: { hitRate: 0, totalEntries: 0, memoryUsage: 0 },
  });

  const [isVisible, setIsVisible] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);

  // 收集性能指标
  const collectMetrics = () => {
    // Web Vitals
    if (typeof window !== 'undefined' && 'performance' in window) {
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      const paint = performance.getEntriesByType('paint');

      const fcp = paint.find(entry => entry.name === 'first-contentful-paint');
      const lcp = performance.getEntriesByType('largest-contentful-paint')[0] as PerformanceEntry;

      // 内存使用情况
      const memoryInfo = (performance as any).memory || {
        usedJSHeapSize: 0,
        totalJSHeapSize: 0,
        jsHeapSizeLimit: 0,
      };

      // 缓存统计
      const cacheStats = getCacheStats();

      setMetrics({
        pageLoadTime: navigation ? navigation.loadEventEnd - navigation.fetchStart : 0,
        firstContentfulPaint: fcp ? fcp.startTime : 0,
        largestContentfulPaint: lcp ? lcp.startTime : 0,
        cumulativeLayoutShift: 0, // 需要Web Vitals库来准确测量

        memoryUsage: {
          used: memoryInfo.usedJSHeapSize,
          total: memoryInfo.totalJSHeapSize,
          limit: memoryInfo.jsHeapSizeLimit,
        },

        networkRequests: {
          total: performance.getEntriesByType('resource').length,
          failed: 0, // 需要额外追踪
          avgResponseTime: calculateAvgResponseTime(),
        },

        cacheStats,
      });
    }
  };

  // 计算平均响应时间
  const calculateAvgResponseTime = () => {
    const apiTimes = Object.values(performanceStore.metrics.apiResponseTimes);
    return apiTimes.length > 0
      ? apiTimes.reduce((sum, time) => sum + time, 0) / apiTimes.length
      : 0;
  };

  // 格式化时间
  const formatTime = (ms: number) => {
    if (ms < 1000) return `${Math.round(ms)}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
  };

  // 格式化字节数
  const formatBytes = (bytes: number) => {
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unitIndex = 0;

    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }

    return `${size.toFixed(2)} ${units[unitIndex]}`;
  };

  // 获取性能等级
  const getPerformanceGrade = (metric: string, value: number) => {
    const thresholds: Record<string, { good: number; needs: number }> = {
      pageLoadTime: { good: 2000, needs: 4000 },
      firstContentfulPaint: { good: 1800, needs: 3000 },
      largestContentfulPaint: { good: 2500, needs: 4000 },
      avgResponseTime: { good: 500, needs: 1000 },
    };

    const threshold = thresholds[metric];
    if (!threshold) return 'unknown';

    if (value <= threshold.good) return 'good';
    if (value <= threshold.needs) return 'needs-improvement';
    return 'poor';
  };

  // 性能等级样式
  const getGradeStyle = (grade: string) => {
    switch (grade) {
      case 'good':
        return 'bg-green-500/10 text-green-500 border-green-500/20';
      case 'needs-improvement':
        return 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20';
      case 'poor':
        return 'bg-red-500/10 text-red-500 border-red-500/20';
      default:
        return 'bg-gray-500/10 text-gray-500 border-gray-500/20';
    }
  };

  // 自动刷新
  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(() => {
      collectMetrics();
    }, 2000);

    return () => clearInterval(interval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRefresh]);

  // 初始收集
  useEffect(() => {
    collectMetrics();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 键盘快捷键显示/隐藏
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key === 'P') {
        e.preventDefault();
        setIsVisible(prev => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (!isVisible) {
    return (
      <div className="fixed top-4 right-4 z-50">
        <Button
          size="sm"
          variant="outline"
          onClick={() => setIsVisible(true)}
          className="bg-black/80 border-gray-600 text-white hover:bg-gray-800"
        >
          <Activity className="h-4 w-4 mr-2" />
          性能监控
        </Button>
      </div>
    );
  }

  return (
    <div className="fixed top-4 right-4 z-50 w-96 max-h-[80vh] overflow-auto">
      <Card className="bg-black/95 border-gray-600 text-white backdrop-blur">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <Activity className="h-5 w-5" />
              性能监控
            </CardTitle>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setAutoRefresh(!autoRefresh)}
                className={`h-8 ${autoRefresh ? 'bg-green-500/20 border-green-500' : 'border-gray-600'}`}
              >
                <RefreshCw className={`h-3 w-3 ${autoRefresh ? 'animate-spin' : ''}`} />
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setIsVisible(false)}
                className="h-8 border-gray-600"
              >
                ×
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <Tabs defaultValue="vitals" className="w-full">
            <TabsList className="grid w-full grid-cols-3 bg-gray-800">
              <TabsTrigger value="vitals">Core Vitals</TabsTrigger>
              <TabsTrigger value="memory">内存</TabsTrigger>
              <TabsTrigger value="cache">缓存</TabsTrigger>
            </TabsList>

            <TabsContent value="vitals" className="space-y-3 mt-4">
              {/* 页面加载时间 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    页面加载
                  </span>
                  <Badge className={getGradeStyle(getPerformanceGrade('pageLoadTime', metrics.pageLoadTime))}>
                    {formatTime(metrics.pageLoadTime)}
                  </Badge>
                </div>
              </div>

              {/* FCP */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <Zap className="h-4 w-4" />
                    首次内容绘制
                  </span>
                  <Badge className={getGradeStyle(getPerformanceGrade('firstContentfulPaint', metrics.firstContentfulPaint))}>
                    {formatTime(metrics.firstContentfulPaint)}
                  </Badge>
                </div>
              </div>

              {/* LCP */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4" />
                    最大内容绘制
                  </span>
                  <Badge className={getGradeStyle(getPerformanceGrade('largestContentfulPaint', metrics.largestContentfulPaint))}>
                    {formatTime(metrics.largestContentfulPaint)}
                  </Badge>
                </div>
              </div>

              {/* 平均API响应时间 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <Network className="h-4 w-4" />
                    API响应
                  </span>
                  <Badge className={getGradeStyle(getPerformanceGrade('avgResponseTime', metrics.networkRequests.avgResponseTime))}>
                    {formatTime(metrics.networkRequests.avgResponseTime)}
                  </Badge>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="memory" className="space-y-3 mt-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <Cpu className="h-4 w-4" />
                    JS堆内存
                  </span>
                  <span className="text-xs text-gray-400">
                    {formatBytes(metrics.memoryUsage.used)} / {formatBytes(metrics.memoryUsage.limit)}
                  </span>
                </div>
                <Progress
                  value={(metrics.memoryUsage.used / metrics.memoryUsage.limit) * 100}
                  className="h-2"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <HardDrive className="h-4 w-4" />
                    网络请求
                  </span>
                  <span className="text-xs">
                    {metrics.networkRequests.total} 个请求
                  </span>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="cache" className="space-y-3 mt-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span>缓存命中率</span>
                  <Badge variant="outline">
                    {(metrics.cacheStats.hitRate * 100).toFixed(1)}%
                  </Badge>
                </div>
                <Progress
                  value={metrics.cacheStats.hitRate * 100}
                  className="h-2"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span>缓存条目</span>
                  <span className="text-xs">{metrics.cacheStats.totalEntries}</span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span>缓存内存</span>
                  <span className="text-xs">{formatBytes(metrics.cacheStats.memoryUsage)}</span>
                </div>
              </div>
            </TabsContent>
          </Tabs>

          {/* 操作按钮 */}
          <div className="flex gap-2 pt-2">
            <Button
              size="sm"
              variant="outline"
              onClick={collectMetrics}
              className="flex-1 h-8 border-gray-600"
            >
              刷新数据
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                performanceStore.invalidateCache('');
                collectMetrics();
              }}
              className="flex-1 h-8 border-gray-600"
            >
              清理缓存
            </Button>
          </div>

          {/* 快捷键提示 */}
          <div className="text-xs text-gray-500 text-center pt-2">
            按 Ctrl+Shift+P 切换显示
          </div>
        </CardContent>
      </Card>
    </div>
  );
}