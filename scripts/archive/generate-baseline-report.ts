#!/usr/bin/env tsx
/**
 * 性能基线报告生成工具
 *
 * Week 1: 分析收集的性能数据，生成基线报告
 *
 * 功能:
 * - 读取所有性能快照文件
 * - 分析 Web Vitals 趋势（LCP, CLS, FID, FCP, TTFB, INP）
 * - 计算性能指标统计（均值、中位数、P95、P99）
 * - 识别性能瓶颈组件
 * - 生成 Markdown 格式的基线报告
 *
 * 使用方式:
 * ```bash
 * npx tsx scripts/generate-baseline-report.ts
 * npx tsx scripts/generate-baseline-report.ts --output docs/baseline-report.md
 * ```
 */

import fs from 'fs';
import path from 'path';

const REPORTS_DIR = path.join(process.cwd(), 'docs/performance-reports');
const DEFAULT_OUTPUT = path.join(process.cwd(), 'docs/performance-baseline-report.md');

interface WebVitalsMetric {
  id: string;
  name: string;
  value: number;
  rating: 'good' | 'needs-improvement' | 'poor';
  timestamp: number;
  url?: string;
}

interface ComponentMetric {
  name: string;
  renderCount: number;
  avgRenderTime: number;
  maxRenderTime: number;
}

interface PerformanceMetrics {
  renderTimes: number[];
  avgRenderTime: number;
  maxRenderTime: number;
  minRenderTime: number;
  cacheHits: number;
  cacheMisses: number;
  cacheHitRate: number;
  networkRequests: number;
  failedRequests: number;
  avgRequestTime: number;
  componentMetrics: ComponentMetric[];
}

interface PerformanceSnapshot {
  timestamp: number;
  date: string;
  webVitals?: WebVitalsMetric[];
  monitorMetrics?: PerformanceMetrics;
}

/**
 * 读取所有性能快照
 */
function loadSnapshots(): PerformanceSnapshot[] {
  if (!fs.existsSync(REPORTS_DIR)) {
    console.warn(`⚠️  报告目录不存在: ${REPORTS_DIR}`);
    return [];
  }

  const files = fs.readdirSync(REPORTS_DIR)
    .filter(file => file.endsWith('.json'))
    .sort();

  console.log(`📂 找到 ${files.length} 个性能快照文件`);

  return files.map(file => {
    const filepath = path.join(REPORTS_DIR, file);
    const content = fs.readFileSync(filepath, 'utf-8');
    return JSON.parse(content);
  });
}

/**
 * 分析 Web Vitals 数据
 */
function analyzeWebVitals(snapshots: PerformanceSnapshot[]) {
  const allMetrics: WebVitalsMetric[] = [];

  snapshots.forEach(snapshot => {
    if (snapshot.webVitals) {
      allMetrics.push(...snapshot.webVitals);
    }
  });

  if (allMetrics.length === 0) {
    return null;
  }

  // 按指标类型分组
  const grouped = allMetrics.reduce((acc, metric) => {
    if (!acc[metric.name]) {
      acc[metric.name] = [];
    }
    acc[metric.name].push(metric.value);
    return acc;
  }, {} as Record<string, number[]>);

  // 计算统计数据
  const stats: Record<string, any> = {};

  Object.keys(grouped).forEach(name => {
    const values = grouped[name].sort((a, b) => a - b);
    stats[name] = {
      count: values.length,
      avg: values.reduce((a, b) => a + b, 0) / values.length,
      median: values[Math.floor(values.length * 0.5)],
      p75: values[Math.floor(values.length * 0.75)],
      p95: values[Math.floor(values.length * 0.95)],
      p99: values[Math.floor(values.length * 0.99)],
      min: Math.min(...values),
      max: Math.max(...values),
    };
  });

  return stats;
}

/**
 * 分析组件性能
 */
function analyzeComponentPerformance(snapshots: PerformanceSnapshot[]) {
  const componentMap = new Map<string, ComponentMetric>();

  snapshots.forEach(snapshot => {
    if (snapshot.monitorMetrics?.componentMetrics) {
      snapshot.monitorMetrics.componentMetrics.forEach(component => {
        const existing = componentMap.get(component.name);
        if (!existing || component.avgRenderTime > existing.avgRenderTime) {
          componentMap.set(component.name, component);
        }
      });
    }
  });

  return Array.from(componentMap.values())
    .sort((a, b) => b.avgRenderTime - a.avgRenderTime)
    .slice(0, 10);
}

/**
 * 格式化值
 */
function formatValue(name: string, value: number): string {
  if (name === 'CLS') {
    return value.toFixed(3);
  }
  return `${Math.round(value)}ms`;
}

/**
 * 获取评级
 */
function getRating(name: string, value: number): string {
  const thresholds: Record<string, { good: number; poor: number }> = {
    CLS: { good: 0.1, poor: 0.25 },
    FID: { good: 100, poor: 300 },
    FCP: { good: 1800, poor: 3000 },
    LCP: { good: 2500, poor: 4000 },
    TTFB: { good: 600, poor: 1500 },
    INP: { good: 200, poor: 500 },
  };

  const threshold = thresholds[name];
  if (!threshold) return '✅';

  if (value <= threshold.good) return '✅';
  if (value <= threshold.poor) return '⚠️';
  return '❌';
}

/**
 * 生成 Markdown 报告
 */
function generateMarkdownReport(snapshots: PerformanceSnapshot[]): string {
  const webVitalsStats = analyzeWebVitals(snapshots);
  const topSlowComponents = analyzeComponentPerformance(snapshots);

  const startDate = new Date(snapshots[0]?.timestamp || Date.now()).toLocaleDateString('zh-CN');
  const endDate = new Date(snapshots[snapshots.length - 1]?.timestamp || Date.now()).toLocaleDateString('zh-CN');

  let report = `# 性能基线报告

**生成时间**: ${new Date().toLocaleString('zh-CN')}
**数据范围**: ${startDate} - ${endDate}
**快照数量**: ${snapshots.length}

---

## 📊 Web Vitals 分析

`;

  if (webVitalsStats) {
    const metrics = ['LCP', 'CLS', 'FID', 'FCP', 'TTFB', 'INP'];

    report += '### 核心指标统计\n\n';
    report += '| 指标 | 平均值 | 中位数 | P75 | P95 | P99 | 最小值 | 最大值 | 样本数 | 评级 |\n';
    report += '|------|--------|--------|-----|-----|-----|--------|--------|--------|------|\n';

    metrics.forEach(name => {
      const stat = webVitalsStats[name];
      if (stat) {
        report += `| ${name} | ${formatValue(name, stat.avg)} | ${formatValue(name, stat.median)} | ${formatValue(name, stat.p75)} | ${formatValue(name, stat.p95)} | ${formatValue(name, stat.p99)} | ${formatValue(name, stat.min)} | ${formatValue(name, stat.max)} | ${stat.count} | ${getRating(name, stat.avg)} |\n`;
      }
    });

    report += '\n### 性能目标对比\n\n';
    report += '| 指标 | 目标值 | 当前均值 | 达标状态 |\n';
    report += '|------|--------|----------|----------|\n';

    const targets = {
      LCP: 2500,
      CLS: 0.1,
      FID: 100,
      FCP: 1800,
      TTFB: 600,
      INP: 200,
    };

    Object.entries(targets).forEach(([name, target]) => {
      const stat = webVitalsStats[name];
      if (stat) {
        const isGood = stat.avg <= target;
        const status = isGood ? '✅ 达标' : '❌ 未达标';
        report += `| ${name} | ${formatValue(name, target)} | ${formatValue(name, stat.avg)} | ${status} |\n`;
      }
    });
  } else {
    report += '⚠️ 暂无 Web Vitals 数据\n\n';
  }

  report += '\n---\n\n';
  report += '## 🐌 最慢组件 Top 10\n\n';

  if (topSlowComponents.length > 0) {
    report += '| 排名 | 组件名称 | 平均渲染时间 | 最长渲染时间 | 渲染次数 |\n';
    report += '|------|----------|--------------|--------------|----------|\n';

    topSlowComponents.forEach((component, index) => {
      report += `| ${index + 1} | \`${component.name}\` | ${component.avgRenderTime.toFixed(2)}ms | ${component.maxRenderTime.toFixed(2)}ms | ${component.renderCount} |\n`;
    });
  } else {
    report += '⚠️ 暂无组件性能数据\n\n';
  }

  report += '\n---\n\n';
  report += '## 💡 性能优化建议\n\n';

  const recommendations: string[] = [];

  if (webVitalsStats) {
    if (webVitalsStats.LCP?.avg > 2500) {
      recommendations.push('**LCP 优化**: 当前最大内容绘制时间过长，建议优化图片加载、使用 CDN、减少阻塞资源');
    }
    if (webVitalsStats.CLS?.avg > 0.1) {
      recommendations.push('**CLS 优化**: 布局偏移较大，建议为图片/广告预留空间、避免动态注入内容');
    }
    if (webVitalsStats.FID?.avg > 100) {
      recommendations.push('**FID 优化**: 首次输入延迟较高，建议减少主线程工作、拆分长任务、使用 Web Workers');
    }
    if (webVitalsStats.TTFB?.avg > 600) {
      recommendations.push('**TTFB 优化**: 服务器响应时间较慢，建议优化数据库查询、使用服务器缓存、优化 API 性能');
    }
  }

  if (topSlowComponents.length > 0 && topSlowComponents[0].avgRenderTime > 16) {
    recommendations.push(`**组件优化**: \`${topSlowComponents[0].name}\` 渲染时间过长 (${topSlowComponents[0].avgRenderTime.toFixed(2)}ms)，建议使用 React.memo 或 useMemo 优化`);
  }

  if (recommendations.length > 0) {
    recommendations.forEach((rec, index) => {
      report += `${index + 1}. ${rec}\n`;
    });
  } else {
    report += '✅ 当前性能表现良好，无明显瓶颈\n';
  }

  report += '\n---\n\n';
  report += '## 📈 下一步行动\n\n';
  report += '1. 持续监控性能指标，建立性能预算\n';
  report += '2. 针对慢组件进行优化（React.memo, useMemo, useCallback）\n';
  report += '3. 优化资源加载策略（懒加载、代码分割、预加载）\n';
  report += '4. 实施 RSC（React Server Components）改造\n';
  report += '5. 定期回顾性能报告，确保性能不退化\n\n';

  return report;
}

/**
 * 主函数
 */
async function main() {
  const args = process.argv.slice(2);
  const outputPath = args.includes('--output')
    ? args[args.indexOf('--output') + 1]
    : DEFAULT_OUTPUT;

  console.log('📊 性能基线报告生成工具 v1.0');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  // 加载快照
  const snapshots = loadSnapshots();

  if (snapshots.length === 0) {
    console.log('⚠️  没有找到性能快照数据');
    console.log('💡 请先收集性能数据:');
    console.log('   1. 启动开发服务器: npm run dev');
    console.log('   2. 在浏览器控制台运行: window.__PERFORMANCE__.export()');
    console.log('   3. 保存输出到 docs/performance-reports/ 目录\n');
    return;
  }

  // 生成报告
  console.log(`📝 正在分析 ${snapshots.length} 个性能快照...`);
  const report = generateMarkdownReport(snapshots);

  // 保存报告
  const outputDir = path.dirname(outputPath);
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  fs.writeFileSync(outputPath, report, 'utf-8');

  console.log(`✅ 基线报告已生成: ${outputPath}`);
  console.log(`📄 报告大小: ${(report.length / 1024).toFixed(2)} KB\n`);
}

// 运行脚本
if (require.main === module) {
  main().catch(console.error);
}

export { generateMarkdownReport, analyzeWebVitals, analyzeComponentPerformance };
