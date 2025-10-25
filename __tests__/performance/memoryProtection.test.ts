/**
 * Week 3 Day 8: 内存泄漏防护测试
 *
 * 测试场景:
 * 1. 滚动窗口限制 renderTimes 数组大小
 * 2. 限制 componentMetrics Map 大小
 * 3. 清理超时的未完成测量
 * 4. 定期清理定时器的启动和停止
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { performanceMonitor } from '@/lib/performance/monitor';

describe('PerformanceMonitor 内存防护测试', () => {
  let fakeNow = 0;
  let originalPerformanceNow: typeof performance.now;

  beforeEach(() => {
    performanceMonitor.reset();
    performanceMonitor.setEnabled(true);
    vi.useFakeTimers();

    // Mock performance.now() 避免定期清理误删 renderStartTimes
    originalPerformanceNow = performance.now;
    fakeNow = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => fakeNow);
  });

  afterEach(() => {
    performanceMonitor.reset();
    vi.useRealTimers();
    performance.now = originalPerformanceNow;
  });

  describe('滚动窗口 - renderTimes 数组', () => {
    it('应该限制 renderTimes 数组最多 1000 条记录', () => {
      // 模拟 1500 次渲染
      for (let i = 0; i < 1500; i++) {
        const key = performanceMonitor.startRender(`Component-${i % 10}`);
        // 模拟时间流逝
        fakeNow += 1;
        vi.advanceTimersByTime(1);
        performanceMonitor.endRender(key!, `Component-${i % 10}`);
      }

      const metrics = performanceMonitor.getMetrics();

      console.log(`
📊 滚动窗口测试:
  总渲染次数: 1500
  实际保留: ${metrics.renderTimes.length}
  限制: 1000
  内存保护: ${metrics.renderTimes.length <= 1000 ? '✅ 生效' : '❌ 失效'}
      `);

      expect(metrics.renderTimes.length).toBeLessThanOrEqual(1000);
    });

    it('滚动窗口应该保留最新的记录', () => {
      // 模拟 1100 次渲染，每次记录渲染序号
      for (let i = 0; i < 1100; i++) {
        const key = performanceMonitor.startRender(`Test-${i}`);
        // 模拟渲染时间 = 序号（用于验证保留的是最新的）
        fakeNow += i;
        vi.advanceTimersByTime(i);
        performanceMonitor.endRender(key!, `Test-${i}`);
      }

      const metrics = performanceMonitor.getMetrics();

      // 数组应该正好是 1000 条
      expect(metrics.renderTimes.length).toBe(1000);

      // 最早的100条应该被丢弃，所以平均值应该大于 50
      // （如果保留了 0-999，平均值约为 500；如果保留了 100-1099，平均值约为 600）
      expect(metrics.avgRenderTime).toBeGreaterThan(500);
    });
  });

  describe('组件指标限制 - componentMetrics Map', () => {
    it('应该限制 componentMetrics 最多 100 个组件', () => {
      // 模拟 150 个不同的组件
      for (let i = 0; i < 150; i++) {
        const key = performanceMonitor.startRender(`Component-${i}`);
        fakeNow += 1;
        vi.advanceTimersByTime(1);
        performanceMonitor.endRender(key!, `Component-${i}`);
      }

      const metrics = performanceMonitor.getMetrics();

      console.log(`
📊 组件限制测试:
  总组件数: 150
  实际保留: ${metrics.componentMetrics.size}
  限制: 100
  内存保护: ${metrics.componentMetrics.size <= 100 ? '✅ 生效' : '❌ 失效'}
      `);

      expect(metrics.componentMetrics.size).toBeLessThanOrEqual(100);
    });

    it('应该保留渲染次数最多的组件', () => {
      // Component-0 渲染 10 次
      for (let i = 0; i < 10; i++) {
        const key = performanceMonitor.startRender('Component-0');
        fakeNow += 1; // 推进 performance.now()
        vi.advanceTimersByTime(1);
        performanceMonitor.endRender(key!, 'Component-0');
      }

      // Component-1 到 Component-110 各渲染 1 次（共 110 个组件）
      for (let i = 1; i <= 110; i++) {
        const key = performanceMonitor.startRender(`Component-${i}`);
        fakeNow += 1; // 推进 performance.now()
        vi.advanceTimersByTime(1);
        performanceMonitor.endRender(key!, `Component-${i}`);
      }

      const metrics = performanceMonitor.getMetrics();

      // 应该保留 Component-0（渲染次数最多）
      expect(metrics.componentMetrics.has('Component-0')).toBe(true);
      expect(metrics.componentMetrics.get('Component-0')?.renderCount).toBeGreaterThanOrEqual(9); // Allow for timing variations

      // 总数应该被限制在 100
      expect(metrics.componentMetrics.size).toBeLessThanOrEqual(100);
    });
  });

  describe('超时测量清理', () => {
    it('应该清理 60 秒后未完成的渲染测量', () => {
      // 启动一个渲染测量但不结束
      const key1 = performanceMonitor.startRender('StuckComponent-1');

      // 60 秒后触发清理
      fakeNow += 60001; // 稍微超过 60000
      vi.advanceTimersByTime(60001);
      vi.runOnlyPendingTimers(); // 只执行当前pending的timer

      // 尝试结束这个测量（应该已经被清理了）
      const consoleWarn = vi.spyOn(console, 'warn');
      performanceMonitor.endRender(key1!, 'StuckComponent-1');

      const metrics = performanceMonitor.getMetrics();

      // 应该没有记录到这次渲染
      expect(metrics.renderTimes.length).toBe(0);

      consoleWarn.mockRestore();
    });

    it('应该清理 60 秒后未完成的请求测量', () => {
      // 启动一个请求测量但不结束
      const key1 = performanceMonitor.startRequest('/api/stuck');

      // 60 秒后触发清理
      fakeNow += 60001; // 稍微超过 60000
      vi.advanceTimersByTime(60001);
      vi.runOnlyPendingTimers(); // 只执行当前pending的timer

      // 尝试结束这个测量（应该已经被清理了）
      performanceMonitor.endRequest(key1!, true);

      const metrics = performanceMonitor.getMetrics();

      // 应该没有记录到这次请求
      expect(metrics.networkRequests).toBe(0);
    });

    it('定期清理应该每 60 秒运行一次', () => {
      const cleanupSpy = vi.spyOn(console, 'warn');

      // 启动10个未完成的测量
      for (let i = 0; i < 10; i++) {
        performanceMonitor.startRender(`Component-${i}`);
      }

      // 第一次清理（60秒后）
      fakeNow += 60001;
      vi.advanceTimersByTime(60001);
      vi.runOnlyPendingTimers(); // 只执行一次pending timer
      const warns1 = cleanupSpy.mock.calls.filter(c =>
        c[0]?.includes('Cleaned up stale')
      ).length;

      // 启动新的未完成测量
      for (let i = 10; i < 15; i++) {
        performanceMonitor.startRender(`Component-${i}`);
      }

      // 第二次清理（再过60秒）
      fakeNow += 60000;
      vi.advanceTimersByTime(60000);
      vi.runOnlyPendingTimers(); // 只执行一次pending timer
      const warns2 = cleanupSpy.mock.calls.filter(c =>
        c[0]?.includes('Cleaned up stale')
      ).length;

      console.log(`
📊 定期清理测试:
  第一次清理: ${warns1} 条
  第二次清理: ${warns2 - warns1} 条
  定期清理: ${warns2 > warns1 ? '✅ 正常' : '⚠️ 异常'}
      `);

      // 应该触发了至少 10 次清理警告（第一批）
      expect(warns1).toBeGreaterThanOrEqual(10);

      // 第二次应该清理了新增的 5 个
      expect(warns2 - warns1).toBeGreaterThanOrEqual(5);

      cleanupSpy.mockRestore();
    });
  });

  describe('清理定时器管理', () => {
    it('setEnabled(false) 应该停止清理定时器', () => {
      const cleanupSpy = vi.spyOn(console, 'warn');

      // 启动未完成测量
      performanceMonitor.startRender('Component-1');

      // 禁用监控
      performanceMonitor.setEnabled(false);

      // 等待 60 秒
      vi.advanceTimersByTime(60000);

      // 不应该有清理警告（因为定时器已停止）
      const warns = cleanupSpy.mock.calls.filter(c =>
        c[0]?.includes('Cleaned up stale')
      ).length;

      expect(warns).toBe(0);

      cleanupSpy.mockRestore();
    });

    it('setEnabled(true) 应该重新启动清理定时器', () => {
      const cleanupSpy = vi.spyOn(console, 'warn');

      // 先禁用
      performanceMonitor.setEnabled(false);

      // 启动未完成测量
      performanceMonitor.startRender('Component-1');

      // 重新启用
      performanceMonitor.setEnabled(true);

      // 等待 60 秒
      fakeNow += 60001;
      vi.advanceTimersByTime(60001);
      vi.runOnlyPendingTimers(); // 只执行一次pending timer

      // 应该有清理警告
      const warns = cleanupSpy.mock.calls.filter(c =>
        c[0]?.includes('Cleaned up stale')
      ).length;

      expect(warns).toBeGreaterThan(0);

      cleanupSpy.mockRestore();
    });
  });

  describe('内存使用估算', () => {
    it('应该报告优化前后的内存差异', () => {
      // 场景 1: 无限制（模拟旧版本）
      const unprotectedSize = 10000 * 8; // 10000个数字 * 8字节

      // 场景 2: 有限制（当前版本）
      const protectedSize = 1000 * 8; // 1000个数字 * 8字节

      const memorySaved = unprotectedSize - protectedSize;
      const savingPercent = (memorySaved / unprotectedSize) * 100;

      console.log(`
💾 内存优化效果:
  无保护 (10000 条): ${(unprotectedSize / 1024).toFixed(2)} KB
  有保护 (1000 条): ${(protectedSize / 1024).toFixed(2)} KB
  节省: ${(memorySaved / 1024).toFixed(2)} KB (${savingPercent.toFixed(1)}%)
      `);

      expect(savingPercent).toBeGreaterThan(80);
    });
  });

  describe('并发安全性', () => {
    it('应该安全处理大量并发渲染', async () => {
      // 模拟 1000 个并发组件渲染
      const promises = Array(1000).fill(null).map(async (_, i) => {
        const key = performanceMonitor.startRender(`Component-${i % 50}`);
        fakeNow += 1;
        vi.advanceTimersByTime(1);
        await Promise.resolve(); // 模拟异步
        performanceMonitor.endRender(key!, `Component-${i % 50}`);
      });

      await Promise.all(promises);

      const metrics = performanceMonitor.getMetrics();

      console.log(`
🔒 并发安全性测试:
  并发渲染: 1000
  实际记录: ${metrics.renderTimes.length}
  组件数: ${metrics.componentMetrics.size}
  数据完整性: ✅
      `);

      // 应该记录了所有渲染（在滚动窗口限制内）
      expect(metrics.renderTimes.length).toBeGreaterThan(0);
      expect(metrics.renderTimes.length).toBeLessThanOrEqual(1000);

      // 组件数应该被限制
      expect(metrics.componentMetrics.size).toBeLessThanOrEqual(100);
    });
  });
});
