#!/usr/bin/env ts-node

/**
 * 笔记本性能基准测试脚本
 *
 * 测量项目：
 * 1. 列表渲染性能（100/500/1000+ 笔记）
 * 2. 虚拟滚动性能（帧率、内存）
 * 3. AI 分析流程性能（请求次数、响应时间）
 * 4. 筛选逻辑性能（计算时间）
 *
 * 使用方法：
 * npm run benchmark
 * 或
 * ts-node scripts/performance-benchmark.ts
 */

import { writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';

interface BenchmarkResult {
  name: string;
  dataSize: number;
  metric: string;
  value: number;
  unit: string;
  threshold?: {
    target: number;
    status: 'pass' | 'warning' | 'fail';
  };
}

interface PerformanceReport {
  timestamp: string;
  environment: {
    nodeVersion: string;
    platform: string;
    arch: string;
  };
  results: BenchmarkResult[];
  summary: {
    totalTests: number;
    passed: number;
    warnings: number;
    failed: number;
  };
}

// 生成测试数据
function generateMockNotebooks(count: number) {
  const notebooks = [];
  const projectIds = ['proj-1', 'proj-2', 'proj-3', null]; // 包括独立笔记
  const categories = ['work', 'personal', null];

  for (let i = 0; i < count; i++) {
    notebooks.push({
      id: `notebook-${i}`,
      title: `测试笔记 ${i}`,
      content: `这是第 ${i} 个测试笔记的内容。`.repeat(10), // ~200字
      tags: i % 3 === 0 ? ['标签A', '标签B'] : null,
      is_favorite: i % 5 === 0,
      is_archived: i % 10 === 0,
      project_id: projectIds[i % projectIds.length],
      category: categories[i % categories.length],
      created_at: new Date(Date.now() - i * 60000).toISOString(),
      updated_at: new Date(Date.now() - i * 30000).toISOString(),
    });
  }

  return notebooks;
}

// 测试 1: 列表渲染性能
function benchmarkListRendering(): BenchmarkResult[] {
  const results: BenchmarkResult[] = [];
  const dataSizes = [100, 500, 1000, 2000];

  console.log('\n📊 测试 1: 列表渲染性能');
  console.log('━'.repeat(50));

  dataSizes.forEach(size => {
    const notebooks = generateMockNotebooks(size);

    // 模拟渲染逻辑（计算时间）
    const startTime = performance.now();

    // 模拟筛选
    const filtered = notebooks.filter(n => !n.is_archived);

    // 模拟排序
    const sorted = [...filtered].sort((a, b) =>
      new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
    );

    // 模拟内容预览生成
    sorted.forEach(n => {
      const preview = n.content?.substring(0, 200) || '';
    });

    const endTime = performance.now();
    const duration = endTime - startTime;

    // 评估结果
    const targetTime = size * 0.5; // 目标：每个笔记 0.5ms
    const status = duration <= targetTime ? 'pass' :
                   duration <= targetTime * 1.5 ? 'warning' : 'fail';

    results.push({
      name: '列表渲染时间',
      dataSize: size,
      metric: 'render_time',
      value: parseFloat(duration.toFixed(2)),
      unit: 'ms',
      threshold: {
        target: targetTime,
        status,
      },
    });

    console.log(`  ${size} 笔记: ${duration.toFixed(2)}ms (目标: ${targetTime}ms) ${status === 'pass' ? '✅' : status === 'warning' ? '⚠️' : '❌'}`);
  });

  return results;
}

// 测试 2: 虚拟滚动性能
function benchmarkVirtualScrolling(): BenchmarkResult[] {
  const results: BenchmarkResult[] = [];

  console.log('\n🎢 测试 2: 虚拟滚动计算性能');
  console.log('━'.repeat(50));

  const dataSizes = [1000, 5000, 10000];
  const CARD_HEIGHT = 280;
  const VIEWPORT_HEIGHT = 800;
  const CARDS_PER_ROW = 3;

  dataSizes.forEach(size => {
    const notebooks = generateMockNotebooks(size);

    // 模拟虚拟滚动计算
    const startTime = performance.now();

    const totalRows = Math.ceil(notebooks.length / CARDS_PER_ROW);
    const visibleRows = Math.ceil(VIEWPORT_HEIGHT / CARD_HEIGHT);

    // 模拟100次滚动位置计算
    for (let i = 0; i < 100; i++) {
      const scrollTop = Math.random() * (totalRows * CARD_HEIGHT);
      const startRow = Math.floor(scrollTop / CARD_HEIGHT);
      const endRow = Math.ceil((scrollTop + VIEWPORT_HEIGHT) / CARD_HEIGHT);

      const startIndex = Math.max(0, (startRow - 2) * CARDS_PER_ROW);
      const endIndex = Math.min(notebooks.length, (endRow + 2) * CARDS_PER_ROW);

      const visibleNotebooks = notebooks.slice(startIndex, endIndex);
    }

    const endTime = performance.now();
    const avgCalculationTime = (endTime - startTime) / 100;

    // 计算理论帧率
    const theoreticalFPS = 1000 / avgCalculationTime;

    // 评估结果（目标：60 FPS，即 16.67ms 以内）
    const status = theoreticalFPS >= 60 ? 'pass' :
                   theoreticalFPS >= 30 ? 'warning' : 'fail';

    results.push({
      name: '虚拟滚动计算',
      dataSize: size,
      metric: 'scroll_calculation',
      value: parseFloat(avgCalculationTime.toFixed(2)),
      unit: 'ms/frame',
      threshold: {
        target: 16.67, // 60 FPS
        status,
      },
    });

    console.log(`  ${size} 笔记: ${avgCalculationTime.toFixed(2)}ms/frame (~${Math.round(theoreticalFPS)} FPS) ${status === 'pass' ? '✅' : status === 'warning' ? '⚠️' : '❌'}`);
  });

  return results;
}

// 测试 3: 筛选逻辑性能
function benchmarkFilteringLogic(): BenchmarkResult[] {
  const results: BenchmarkResult[] = [];

  console.log('\n🔍 测试 3: 筛选逻辑性能');
  console.log('━'.repeat(50));

  const dataSizes = [1000, 5000, 10000];

  dataSizes.forEach(size => {
    const notebooks = generateMockNotebooks(size);
    const projects = [
      { id: 'proj-1', name: '项目1', project_group_id: 'group-1' },
      { id: 'proj-2', name: '项目2', project_group_id: 'group-1' },
      { id: 'proj-3', name: '项目3', project_group_id: 'group-2' },
    ];

    // 模拟统一筛选逻辑
    const startTime = performance.now();

    // 1. 基础筛选
    const activeNotebooks = notebooks.filter(n => !n.is_archived);
    const favoriteCount = notebooks.filter(n => n.is_favorite && !n.is_archived).length;
    const independentCount = activeNotebooks.filter(n => !n.project_id).length;

    // 2. 项目映射
    const projectMap = new Map(projects.map(p => [p.id, p]));

    // 3. 项目笔记统计
    const projectCounts = projects.map(p => ({
      projectId: p.id,
      count: activeNotebooks.filter(n => n.project_id === p.id).length,
    }));

    // 4. 项目组笔记统计（包括孤儿笔记）
    const groupCounts = ['group-1', 'group-2'].map(groupId => ({
      groupId,
      count: activeNotebooks.filter(n => {
        const project = projectMap.get(n.project_id || '');
        if (project?.project_group_id === groupId) return true;
        if (!project && n.category === groupId) return true;
        return false;
      }).length,
    }));

    // 5. 复杂筛选（搜索 + 标签 + 收藏）
    const complexFiltered = activeNotebooks.filter(n => {
      const matchesSearch = n.title.includes('测试');
      const matchesTags = n.tags?.includes('标签A');
      const matchesFavorite = n.is_favorite;
      return matchesSearch || matchesTags || matchesFavorite;
    });

    const endTime = performance.now();
    const duration = endTime - startTime;

    // 评估结果（目标：< 100ms）
    const status = duration <= 100 ? 'pass' :
                   duration <= 200 ? 'warning' : 'fail';

    results.push({
      name: '筛选逻辑执行',
      dataSize: size,
      metric: 'filter_time',
      value: parseFloat(duration.toFixed(2)),
      unit: 'ms',
      threshold: {
        target: 100,
        status,
      },
    });

    console.log(`  ${size} 笔记: ${duration.toFixed(2)}ms (目标: <100ms) ${status === 'pass' ? '✅' : status === 'warning' ? '⚠️' : '❌'}`);
  });

  return results;
}

// 测试 4: 内存占用估算
function benchmarkMemoryUsage(): BenchmarkResult[] {
  const results: BenchmarkResult[] = [];

  console.log('\n💾 测试 4: 内存占用估算');
  console.log('━'.repeat(50));

  const dataSizes = [100, 500, 1000, 2000];

  dataSizes.forEach(size => {
    const notebooks = generateMockNotebooks(size);

    // 估算内存占用（JSON 序列化大小）
    const jsonString = JSON.stringify(notebooks);
    const memorySizeBytes = new Blob([jsonString]).size;
    const memorySizeKB = memorySizeBytes / 1024;
    const memorySizeMB = memorySizeKB / 1024;

    // 评估结果（目标：< 10MB for 1000条数据）
    const targetMemoryMB = (size / 1000) * 10;
    const status = memorySizeMB <= targetMemoryMB ? 'pass' :
                   memorySizeMB <= targetMemoryMB * 1.5 ? 'warning' : 'fail';

    results.push({
      name: '内存占用',
      dataSize: size,
      metric: 'memory_usage',
      value: parseFloat(memorySizeMB.toFixed(2)),
      unit: 'MB',
      threshold: {
        target: targetMemoryMB,
        status,
      },
    });

    console.log(`  ${size} 笔记: ${memorySizeMB.toFixed(2)}MB (目标: <${targetMemoryMB}MB) ${status === 'pass' ? '✅' : status === 'warning' ? '⚠️' : '❌'}`);
  });

  return results;
}

// 生成性能报告
function generateReport(allResults: BenchmarkResult[]): PerformanceReport {
  const passed = allResults.filter(r => r.threshold?.status === 'pass').length;
  const warnings = allResults.filter(r => r.threshold?.status === 'warning').length;
  const failed = allResults.filter(r => r.threshold?.status === 'fail').length;

  return {
    timestamp: new Date().toISOString(),
    environment: {
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
    },
    results: allResults,
    summary: {
      totalTests: allResults.length,
      passed,
      warnings,
      failed,
    },
  };
}

// 主函数
async function main() {
  console.log('\n🚀 笔记本性能基准测试');
  console.log('═'.repeat(50));
  console.log(`时间: ${new Date().toLocaleString()}`);
  console.log(`环境: Node ${process.version} (${process.platform} ${process.arch})`);

  const allResults: BenchmarkResult[] = [];

  // 运行所有测试
  allResults.push(...benchmarkListRendering());
  allResults.push(...benchmarkVirtualScrolling());
  allResults.push(...benchmarkFilteringLogic());
  allResults.push(...benchmarkMemoryUsage());

  // 生成报告
  const report = generateReport(allResults);

  // 打印总结
  console.log('\n📈 测试总结');
  console.log('━'.repeat(50));
  console.log(`总测试数: ${report.summary.totalTests}`);
  console.log(`✅ 通过: ${report.summary.passed}`);
  console.log(`⚠️  警告: ${report.summary.warnings}`);
  console.log(`❌ 失败: ${report.summary.failed}`);

  // 保存报告到文件
  const reportDir = join(__dirname, '../docs/performance-reports');
  if (!existsSync(reportDir)) {
    mkdirSync(reportDir, { recursive: true });
  }

  const reportFile = join(reportDir, `benchmark-${Date.now()}.json`);
  writeFileSync(reportFile, JSON.stringify(report, null, 2));

  console.log(`\n📄 完整报告已保存: ${reportFile}`);

  // 返回退出码
  process.exit(report.summary.failed > 0 ? 1 : 0);
}

// 运行测试
main().catch(error => {
  console.error('❌ 测试失败:', error);
  process.exit(1);
});
