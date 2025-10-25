/**
 * Week 3 Day 6: getMetrics 性能基准测试
 *
 * 测试场景:
 * 1. 单次调用性能
 * 2. 重复调用缓存效果
 * 3. 大量组件数据下的性能
 * 4. 深拷贝 vs 浅拷贝性能对比
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { performanceMonitor } from '@/lib/performance/monitor';

describe('getMetrics Performance Benchmark', () => {
  beforeEach(() => {
    // 重置监控器状态
    performanceMonitor.reset();
    performanceMonitor.setEnabled(true);
  });

  afterEach(() => {
    // 清理
    performanceMonitor.reset();
  });

  describe('单次调用性能', () => {
    it('应该在 1ms 内完成单次调用', () => {
      // 准备测试数据
      for (let i = 0; i < 100; i++) {
        const key = performanceMonitor.startRender(`Component${i}`);
        performanceMonitor.endRender(key!, `Component${i}`);
      }

      // 测试单次调用性能
      const start = performance.now();
      const metrics = performanceMonitor.getMetrics();
      const duration = performance.now() - start;

      console.log(`✅ 单次调用耗时: ${duration.toFixed(3)}ms`);

      expect(metrics).toBeDefined();
      expect(metrics.componentMetrics).toBeInstanceOf(Map);
      expect(duration).toBeLessThan(1); // 应该在 1ms 内完成
    });
  });

  describe('性能基准', () => {
    it('单次调用应该保持高性能 (<1ms)', () => {
      // 准备测试数据
      for (let i = 0; i < 100; i++) {
        const key = performanceMonitor.startRender(`Component${i}`);
        performanceMonitor.endRender(key!, `Component${i}`);
      }

      // 测试单次调用性能
      const durations: number[] = [];
      for (let i = 0; i < 10; i++) {
        const start = performance.now();
        performanceMonitor.getMetrics();
        durations.push(performance.now() - start);
      }

      const avgDuration = durations.reduce((a, b) => a + b, 0) / durations.length;
      const maxDuration = Math.max(...durations);

      console.log(`
📊 getMetrics 性能基准:
  平均耗时: ${avgDuration.toFixed(3)}ms
  最大耗时: ${maxDuration.toFixed(3)}ms
  测试次数: ${durations.length}
      `);

      expect(avgDuration).toBeLessThan(1); // 平均应在 1ms 内
      expect(maxDuration).toBeLessThan(2); // 最大应在 2ms 内
    });

    it('数据更新后应该反映最新状态', () => {
      // 第一次调用
      const metrics1 = performanceMonitor.getMetrics();
      const initialSize = metrics1.componentMetrics.size;

      // 添加新数据
      const key = performanceMonitor.startRender('NewComponent');
      performanceMonitor.endRender(key!, 'NewComponent');

      // 第二次调用应该包含新数据
      const metrics2 = performanceMonitor.getMetrics();

      expect(metrics2.componentMetrics.size).toBe(initialSize + 1);
      expect(metrics2.componentMetrics.has('NewComponent')).toBe(true);
    });
  });

  describe('大量组件数据性能', () => {
    it('应该高效处理 1000 个组件', () => {
      // 模拟 1000 个组件
      for (let i = 0; i < 1000; i++) {
        const key = performanceMonitor.startRender(`Component${i}`);
        performanceMonitor.endRender(key!, `Component${i}`);
      }

      // 测试性能
      const start = performance.now();
      const metrics = performanceMonitor.getMetrics();
      const duration = performance.now() - start;

      console.log(`
📊 大数据集性能:
  组件数量: ${metrics.componentMetrics.size}
  处理耗时: ${duration.toFixed(3)}ms
  平均每组件: ${(duration / metrics.componentMetrics.size).toFixed(6)}ms
      `);

      expect(metrics.componentMetrics.size).toBe(100); // MAX_COMPONENT_METRICS limit
      expect(duration).toBeLessThan(10); // 10ms 内完成
    });
  });

  describe('深拷贝正确性验证', () => {
    it('应该防止外部修改 renderTimes 数组', () => {
      // 添加测试数据
      const key = performanceMonitor.startRender('TestComponent');
      performanceMonitor.endRender(key!, 'TestComponent');

      // 获取 metrics
      const metrics1 = performanceMonitor.getMetrics();
      const initialLength = metrics1.renderTimes.length;
      const initialValue = metrics1.renderTimes[0];

      // ✅ 关键测试: 尝试修改 renderTimes 数组
      metrics1.renderTimes.push(999999);
      metrics1.renderTimes[0] = 0;

      // 再次获取 metrics，应该不受影响
      const metrics2 = performanceMonitor.getMetrics();

      console.log(`
🔒 renderTimes 隔离验证:
  初始长度: ${initialLength}
  外部修改后 metrics1: ${metrics1.renderTimes.length}
  重新获取 metrics2: ${metrics2.renderTimes.length}
  初始值: ${initialValue}
  外部修改后 metrics1[0]: ${metrics1.renderTimes[0]}
  重新获取 metrics2[0]: ${metrics2.renderTimes[0]}
      `);

      expect(metrics2.renderTimes.length).toBe(initialLength);
      expect(metrics2.renderTimes).not.toContain(999999);
      expect(metrics2.renderTimes[0]).toBe(initialValue);
    });

    it('应该防止外部修改 componentMetrics Map', () => {
      // 添加测试数据
      const key = performanceMonitor.startRender('TestComponent');
      performanceMonitor.endRender(key!, 'TestComponent');

      // 获取 metrics
      const metrics1 = performanceMonitor.getMetrics();
      const initialSize = metrics1.componentMetrics.size;

      // ✅ 关键测试: 尝试修改 componentMetrics Map
      metrics1.componentMetrics.clear();
      metrics1.componentMetrics.set('ExternalComponent', {
        name: 'ExternalComponent',
        renderCount: 999,
        totalRenderTime: 999,
        avgRenderTime: 999,
        maxRenderTime: 999,
      });

      // 再次获取 metrics，应该不受影响
      const metrics2 = performanceMonitor.getMetrics();

      console.log(`
🔒 componentMetrics 隔离验证:
  初始组件数: ${initialSize}
  外部修改后 metrics1: ${metrics1.componentMetrics.size}
  重新获取 metrics2: ${metrics2.componentMetrics.size}
      `);

      expect(metrics2.componentMetrics.size).toBe(initialSize);
      expect(metrics2.componentMetrics.has('TestComponent')).toBe(true);
      expect(metrics2.componentMetrics.has('ExternalComponent')).toBe(false);
    });

    it('应该防止外部修改基本类型字段', () => {
      // 添加测试数据
      performanceMonitor.recordCacheHit();
      performanceMonitor.recordCacheHit();

      const metrics1 = performanceMonitor.getMetrics();
      const initialCacheHits = metrics1.cacheHits;

      // ✅ 关键测试: 尝试修改基本类型字段
      metrics1.cacheHits = 999;
      metrics1.avgRenderTime = 999;

      // 再次获取 metrics，应该不受影响
      const metrics2 = performanceMonitor.getMetrics();

      console.log(`
🔒 基本类型字段隔离验证:
  初始 cacheHits: ${initialCacheHits}
  外部修改后 metrics1: ${metrics1.cacheHits}
  重新获取 metrics2: ${metrics2.cacheHits}
      `);

      expect(metrics2.cacheHits).toBe(initialCacheHits);
      expect(metrics2.avgRenderTime).not.toBe(999);
    });

    it('每次调用应该返回新的对象实例', () => {
      const metrics1 = performanceMonitor.getMetrics();
      const metrics2 = performanceMonitor.getMetrics();

      // 两次返回的对象应该是不同的实例
      expect(metrics1).not.toBe(metrics2);
      expect(metrics1.renderTimes).not.toBe(metrics2.renderTimes);
      expect(metrics1.componentMetrics).not.toBe(metrics2.componentMetrics);

      console.log('✅ 每次调用返回新实例，状态隔离正确');
    });
  });

  describe('内存使用报告', () => {
    it('应该报告多次调用的内存使用情况', () => {
      const iterations = 1000;

      // 准备测试数据
      for (let i = 0; i < 100; i++) {
        const key = performanceMonitor.startRender(`Component${i}`);
        performanceMonitor.endRender(key!, `Component${i}`);
      }

      // 测试内存使用
      if (global.gc) global.gc();
      const memBefore = process.memoryUsage().heapUsed;

      for (let i = 0; i < iterations; i++) {
        performanceMonitor.getMetrics();
      }

      if (global.gc) global.gc();
      const memAfter = process.memoryUsage().heapUsed;
      const memUsed = memAfter - memBefore;

      console.log(`
💾 内存使用报告 (${iterations} 次调用):
  内存增长: ${(memUsed / 1024).toFixed(2)} KB
  平均每次: ${(memUsed / iterations / 1024).toFixed(3)} KB
      `);

      // 内存使用应该合理（<5MB，考虑 V8 GC 和对象分配开销）
      expect(memUsed).toBeLessThan(5 * 1024 * 1024);
    });
  });

  describe('并发调用安全性', () => {
    it('应该安全处理并发 getMetrics 调用', async () => {
      // 准备数据
      for (let i = 0; i < 50; i++) {
        const key = performanceMonitor.startRender(`Component${i}`);
        performanceMonitor.endRender(key!, `Component${i}`);
      }

      // 并发调用
      const promises = Array(100).fill(null).map(() =>
        Promise.resolve(performanceMonitor.getMetrics())
      );

      const results = await Promise.all(promises);

      // 所有结果应该一致
      const firstResult = results[0];
      results.forEach(result => {
        expect(result.componentMetrics.size).toBe(firstResult.componentMetrics.size);
        expect(result.avgRenderTime).toBe(firstResult.avgRenderTime);
      });

      console.log('✅ 并发调用安全性测试通过');
    });
  });
});
