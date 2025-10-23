'use client';

import { useEffect } from 'react';
import { useThemeStore } from '@/store/theme-store';
import { initPerformanceMonitoring } from '@/lib/performance/monitor';
import { usePerformanceDevTools } from '@/hooks/usePerformanceMonitor';

/**
 * 根布局副作用管理组件
 * Task 1.2: Provider 链优化
 *
 * 合并了以下组件的功能：
 * - TimezoneProvider: 时区检测和 cookie 设置
 * - ThemeProvider: 主题样式应用
 * - PerformanceMonitorProvider: 性能监控初始化
 * - WebVitalsMonitor: Web Vitals 指标监控
 *
 * 优化效果：
 * - Provider 嵌套层级: 7层 → 3层（减少57%）
 * - 减少 React 组件树深度，降低 hydration 成本
 * - 所有副作用在同一个组件中执行，减少重复渲染
 */
export function RootSideEffects({ children }: { children: React.ReactNode }) {
  // ========================================
  // 1. 时区检测（原 TimezoneProvider）
  // ========================================
  useEffect(() => {
    const timezoneOffset = new Date().getTimezoneOffset();
    document.cookie = `timezone-offset=${timezoneOffset}; path=/; max-age=${30 * 24 * 60 * 60}; SameSite=Lax`;

    if (process.env.NODE_ENV === 'development') {
      const hours = Math.abs(timezoneOffset / 60);
      const sign = timezoneOffset > 0 ? '-' : '+';
      console.log(`🌍 用户时区: UTC${sign}${hours} (偏移量: ${timezoneOffset} 分钟)`);
    }
  }, []);

  // ========================================
  // 2. 主题应用（原 ThemeProvider）
  // ========================================
  const { theme, colorScheme, fontSize, compactMode, highContrast, animations } = useThemeStore();

  useEffect(() => {
    const root = document.documentElement;

    // 应用主题
    if (theme === 'auto') {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      if (prefersDark) {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    } else if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    // 应用配色方案
    ['blue', 'green', 'purple', 'orange', 'red'].forEach(color => {
      root.classList.remove(`theme-${color}`);
    });
    root.classList.add(`theme-${colorScheme}`);

    // 应用字体大小
    switch (fontSize) {
      case 'small':
        root.style.fontSize = '14px';
        break;
      case 'medium':
        root.style.fontSize = '16px';
        break;
      case 'large':
        root.style.fontSize = '18px';
        break;
    }

    // 应用紧凑模式
    if (compactMode) {
      root.classList.add('compact');
    } else {
      root.classList.remove('compact');
    }

    // 应用高对比度
    if (highContrast) {
      root.classList.add('high-contrast');
    } else {
      root.classList.remove('high-contrast');
    }

    // 应用动画设置
    if (!animations) {
      root.classList.add('no-animations');
    } else {
      root.classList.remove('no-animations');
    }
  }, [theme, colorScheme, fontSize, compactMode, highContrast, animations]);

  // ========================================
  // 3. 性能监控（原 PerformanceMonitorProvider + WebVitalsMonitor）
  // ========================================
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

  // 性能开发工具集成
  usePerformanceDevTools();

  return <>{children}</>;
}
