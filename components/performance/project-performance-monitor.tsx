"use client";

import { useEffect, useRef } from "react";

/**
 * 项目页面性能监控器
 *
 * 监控指标：
 * - 首屏加载时间 (FCP/LCP)
 * - 交互响应时间 (FID)
 * - 内存使用情况
 * - 缓存命中率
 * - 虚拟滚动性能
 */

interface PerformanceMetrics {
  fcp?: number; // First Contentful Paint
  lcp?: number; // Largest Contentful Paint
  fid?: number; // First Input Delay
  memory?: number; // 内存使用 (MB)
  cacheHitRate?: number; // 缓存命中率
  virtualScrollPerformance?: {
    renderedItems: number;
    totalItems: number;
    scrollFPS: number;
  };
}

interface ProjectPerformanceMonitorProps {
  // 是否启用详细监控（开发环境）
  detailed?: boolean;
  // 监控阈值
  thresholds?: {
    lcp?: number; // LCP阈值 (ms)
    fid?: number; // FID阈值 (ms)
    memory?: number; // 内存阈值 (MB)
  };
  // 性能警告回调
  onPerformanceWarning?: (metric: string, value: number, threshold: number) => void;
}

export function ProjectPerformanceMonitor({
  detailed = false,
  thresholds = {
    lcp: 2500, // 2.5s
    fid: 100,  // 100ms
    memory: 100 // 100MB
  },
  onPerformanceWarning
}: ProjectPerformanceMonitorProps) {
  const metricsRef = useRef<PerformanceMetrics>({});
  const observerRef = useRef<PerformanceObserver | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // 监控Web Vitals
    if ('PerformanceObserver' in window) {
      // LCP监控
      const lcpObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const lastEntry = entries[entries.length - 1] as any;
        if (lastEntry) {
          metricsRef.current.lcp = lastEntry.startTime;

          // 检查是否超过阈值
          if (thresholds.lcp && lastEntry.startTime > thresholds.lcp) {
            console.warn(`[Performance] LCP exceeded threshold: ${lastEntry.startTime.toFixed(0)}ms > ${thresholds.lcp}ms`);
            onPerformanceWarning?.('LCP', lastEntry.startTime, thresholds.lcp);
          }

          if (detailed) {
            console.log(`[Performance] LCP: ${lastEntry.startTime.toFixed(0)}ms`);
          }
        }
      });
      lcpObserver.observe({ entryTypes: ['largest-contentful-paint'] });

      // FID监控
      const fidObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries() as any[];
        entries.forEach(entry => {
          metricsRef.current.fid = entry.processingStart - entry.startTime;

          if (thresholds.fid && metricsRef.current.fid > thresholds.fid) {
            console.warn(`[Performance] FID exceeded threshold: ${metricsRef.current.fid.toFixed(0)}ms > ${thresholds.fid}ms`);
            onPerformanceWarning?.('FID', metricsRef.current.fid, thresholds.fid);
          }

          if (detailed) {
            console.log(`[Performance] FID: ${metricsRef.current.fid.toFixed(0)}ms`);
          }
        });
      });
      fidObserver.observe({ entryTypes: ['first-input'] });

      observerRef.current = lcpObserver;
    }

    // 监控内存使用
    if ('memory' in performance) {
      const updateMemory = () => {
        const memoryInfo = (performance as any).memory;
        if (memoryInfo) {
          const usedMemory = memoryInfo.usedJSHeapSize / 1024 / 1024; // MB
          metricsRef.current.memory = usedMemory;

          if (thresholds.memory && usedMemory > thresholds.memory) {
            console.warn(`[Performance] Memory usage exceeded threshold: ${usedMemory.toFixed(1)}MB > ${thresholds.memory}MB`);
            onPerformanceWarning?.('Memory', usedMemory, thresholds.memory);
          }

          if (detailed) {
            console.log(`[Performance] Memory: ${usedMemory.toFixed(1)}MB`);
          }
        }
      };

      // 每秒更新一次内存监控
      const memoryInterval = setInterval(updateMemory, 1000);

      return () => {
        clearInterval(memoryInterval);
      };
    }
  }, [detailed, thresholds, onPerformanceWarning]);

  // 监控虚拟滚动性能
  useEffect(() => {
    if (!detailed) return;

    let frameCount = 0;
    let lastTime = performance.now();

    const measureScrollFPS = () => {
      frameCount++;
      const currentTime = performance.now();
      const deltaTime = currentTime - lastTime;

      if (deltaTime >= 1000) { // 每秒计算一次
        const fps = Math.round((frameCount * 1000) / deltaTime);

        if (fps < 30) {
          console.warn(`[Performance] Low scroll FPS detected: ${fps}`);
        }

        frameCount = 0;
        lastTime = currentTime;
      }

      requestAnimationFrame(measureScrollFPS);
    };

    // 开始监控
    requestAnimationFrame(measureScrollFPS);
  }, [detailed]);

  // 监控缓存命中率（需要集成到缓存系统中）
  useEffect(() => {
    if (!detailed) return;

    // 监听缓存事件
    const handleCacheEvent = (event: CustomEvent) => {
      if (event.type === 'project-cache-hit' || event.type === 'project-cache-miss') {
        // 这里可以集成更复杂的缓存命中率计算
        console.log(`[Performance] Cache ${event.type}:`, event.detail);
      }
    };

    window.addEventListener('project-cache-hit' as any, handleCacheEvent);
    window.addEventListener('project-cache-miss' as any, handleCacheEvent);

    return () => {
      window.removeEventListener('project-cache-hit' as any, handleCacheEvent);
      window.removeEventListener('project-cache-miss' as any, handleCacheEvent);
    };
  }, [detailed]);

  // 性能报告
  useEffect(() => {
    if (!detailed) return;

    const reportPerformance = () => {
      console.group('[Performance] Metrics Report');
      console.log('LCP:', metricsRef.current.lcp ? `${metricsRef.current.lcp.toFixed(0)}ms` : 'N/A');
      console.log('FID:', metricsRef.current.fid ? `${metricsRef.current.fid.toFixed(0)}ms` : 'N/A');
      console.log('Memory:', metricsRef.current.memory ? `${metricsRef.current.memory.toFixed(1)}MB` : 'N/A');
      console.groupEnd();
    };

    // 页面加载完成后5秒报告性能
    const timeout = setTimeout(reportPerformance, 5000);

    return () => clearTimeout(timeout);
  }, [detailed]);

  return null; // 这是一个监控组件，不渲染任何UI
}

// 性能警告组件
export function PerformanceWarning({ metric, value, threshold }: {
  metric: string;
  value: number;
  threshold: number;
}) {
  return (
    <div className="fixed bottom-4 right-4 bg-yellow-500 text-yellow-900 px-4 py-2 rounded-lg shadow-lg z-50">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium">⚠️ 性能警告</span>
        <span className="text-xs">{`${metric}: ${value.toFixed(0)} > ${threshold}`}</span>
      </div>
    </div>
  );
}

export default ProjectPerformanceMonitor;