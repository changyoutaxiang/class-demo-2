'use client';

import { useEffect } from 'react';
import { initPerformanceMonitoring } from '@/lib/performance/monitor';
import { usePerformanceDevTools } from '@/hooks/usePerformanceMonitor';

/**
 * 性能监控 Provider
 * Week 3 Day 5: 全局性能监控集成
 *
 * 功能:
 * - 初始化性能监控系统
 * - 开发环境启用详细监控和自动报告
 * - 生产环境启用轻量级监控
 * - 暴露全局调试接口
 */
export function PerformanceMonitorProvider({ children }: { children: React.ReactNode }) {
  // 初始化性能监控
  useEffect(() => {
    const isDevelopment = process.env.NODE_ENV === 'development';
    const enableOverride = process.env.NEXT_PUBLIC_ENABLE_PERF_MONITOR === 'true';
    const shouldEnable = isDevelopment || enableOverride;

    const cleanup = initPerformanceMonitoring({
      enabled: shouldEnable,
      autoReport: isDevelopment,
      reportInterval: isDevelopment ? 60000 : 120000,
      registerUnloadListener: isDevelopment,
    });

    if (isDevelopment && shouldEnable) {
      console.log('🔍 [Performance] 性能监控已启用');
      console.log('📊 [Performance] 使用 window.__PERFORMANCE__.report() 查看性能报告');
    }

    return cleanup;
  }, []);

  // 开发工具集成
  usePerformanceDevTools();

  return <>{children}</>;
}
