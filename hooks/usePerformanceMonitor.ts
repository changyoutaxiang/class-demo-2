/**
 * 性能监控 React Hook
 *
 * Week 3 Day 4 优化:
 * - 自动监控组件渲染性能
 * - 追踪组件生命周期
 * - 性能数据可视化
 */

import { useEffect, useRef } from 'react';
import { performanceMonitor } from '@/lib/performance/monitor';

/**
 * 监控组件渲染性能
 *
 * @example
 * ```tsx
 * function MyComponent() {
 *   usePerformanceMonitor('MyComponent');
 *   return <div>...</div>;
 * }
 * ```
 */
export function usePerformanceMonitor(componentName: string) {
  const renderKeyRef = useRef<string>();
  const renderCountRef = useRef(0);

  // ✅ 每次渲染都增加计数 (不放在 useEffect 中)
  renderCountRef.current++;

  useEffect(() => {
    // 开始测量渲染时间
    const key = performanceMonitor.startRender(componentName);
    renderKeyRef.current = key;

    // 结束测量 (在下一个事件循环)
    const timeoutId = setTimeout(() => {
      if (key) {
        performanceMonitor.endRender(key, componentName);
      }
    }, 0);

    return () => {
      clearTimeout(timeoutId);
    };
  }); // ✅ 移除空数组,每次渲染都执行测量

  // 开发环境下打印渲染次数
  useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      const IGNORE_RENDER_WARNING = ['NotebookCard', 'NotebookList', 'ProjectTree'];
      // ✅ Fix: 提高阈值到 50 次,虚拟滚动组件加入白名单
      if (renderCountRef.current > 50 && !IGNORE_RENDER_WARNING.includes(componentName)) {
        console.warn(
          `⚠️ [Performance] ${componentName} 渲染次数较多: ${renderCountRef.current} 次`
        );
      }
    }
  }); // ✅ 移除依赖数组,每次渲染都检查
}

/**
 * 监控异步操作性能
 *
 * @example
 * ```tsx
 * function MyComponent() {
 *   const { measure } = useAsyncPerformance();
 *
 *   const handleClick = async () => {
 *     await measure('fetchData', () => fetchData());
 *   };
 * }
 * ```
 */
export function useAsyncPerformance() {
  const measure = async <T,>(
    name: string,
    fn: () => Promise<T>
  ): Promise<T> => {
    const key = performanceMonitor.startRequest(name);
    try {
      const result = await fn();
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
  };

  return { measure };
}

/**
 * 性能报告 Hook
 * 提供性能指标和报告生成
 *
 * @example
 * ```tsx
 * function PerformanceDashboard() {
 *   const { metrics, report, reset } = usePerformanceReport();
 *
 *   return (
 *     <div>
 *       <p>缓存命中率: {(metrics.cacheHitRate * 100).toFixed(1)}%</p>
 *       <button onClick={reset}>重置</button>
 *     </div>
 *   );
 * }
 * ```
 */
export function usePerformanceReport() {
  const metrics = performanceMonitor.getMetrics();
  const report = performanceMonitor.generateReport();
  const topSlowComponents = performanceMonitor.getTopSlowComponents(10);

  const printReport = () => {
    performanceMonitor.printReport();
  };

  const reset = () => {
    performanceMonitor.reset();
  };

  const exportData = () => {
    return performanceMonitor.exportJSON();
  };

  return {
    metrics,
    report,
    topSlowComponents,
    printReport,
    reset,
    exportData,
  };
}

/**
 * 开发工具性能面板 Hook
 * 用于开发环境显示实时性能指标
 *
 * 🔧 Week 3 Day 9 修复:
 * - 移除依赖数组中的 printReport，避免频繁重建定时器
 * - 全局暴露只在组件挂载时执行一次，避免重复设置
 * - 使用 performanceMonitor 单例直接访问最新数据
 */
export function usePerformanceDevTools() {
  useEffect(() => {
    // 开发环境下每 30 秒打印一次性能报告
    if (process.env.NODE_ENV === 'development') {
      const interval = setInterval(() => {
        console.group('📊 性能监控报告');
        performanceMonitor.printReport();
        console.groupEnd();
      }, 30000);

      return () => clearInterval(interval);
    }
  }, []); // ✅ 空依赖数组，只在挂载时设置一次

  // 暴露全局方法方便调试
  useEffect(() => {
    if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
      // ✅ 使用 getter 函数确保总是获取最新数据
      (window as any).__PERFORMANCE__ = {
        get metrics() {
          return performanceMonitor.getMetrics();
        },
        report: () => performanceMonitor.printReport(),
        reset: () => performanceMonitor.reset(),
        export: () => performanceMonitor.exportJSON(),
        monitor: performanceMonitor,
      };

      console.log('💡 性能监控已启用，使用 window.__PERFORMANCE__ 查看详情');
      console.log('   - window.__PERFORMANCE__.metrics   查看指标');
      console.log('   - window.__PERFORMANCE__.report()  打印报告');
      console.log('   - window.__PERFORMANCE__.reset()   重置数据');
      console.log('   - window.__PERFORMANCE__.export()  导出JSON');
    }
  }, []); // ✅ 空依赖数组，只在挂载时执行一次
}
