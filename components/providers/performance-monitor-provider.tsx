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

    initPerformanceMonitoring({
      enabled: true, // 开发和生产都启用
      autoReport: isDevelopment, // 仅开发环境自动报告
      reportInterval: 60000, // 每分钟打印一次报告
    });

    if (isDevelopment) {
      console.log('🔍 [Performance] 性能监控已启用');
      console.log('📊 [Performance] 使用 window.__PERFORMANCE__.report() 查看性能报告');
    }
  }, []);

  // 开发工具集成
  usePerformanceDevTools();

  return <>{children}</>;
}
