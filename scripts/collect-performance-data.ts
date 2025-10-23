#!/usr/bin/env tsx
/**
 * 性能数据自动收集脚本
 *
 * Week 1: 收集 3 天性能基线数据
 *
 * 功能:
 * - 定期从浏览器 localStorage 读取 Web Vitals 数据
 * - 从 performanceMonitor 导出性能指标
 * - 保存为带时间戳的 JSON 文件
 * - 支持手动触发和定时自动收集
 *
 * 使用方式:
 * ```bash
 * # 手动收集一次
 * npx tsx scripts/collect-performance-data.ts
 *
 * # 定时收集（每小时）
 * npx tsx scripts/collect-performance-data.ts --watch
 * ```
 */

import fs from 'fs';
import path from 'path';

const OUTPUT_DIR = path.join(process.cwd(), 'docs/performance-reports');
const REPORT_PREFIX = 'performance-snapshot';

interface PerformanceSnapshot {
  timestamp: number;
  date: string;
  webVitals?: any[];
  monitorMetrics?: any;
  environment: {
    nodeEnv: string;
    collectMethod: 'manual' | 'auto';
  };
}

/**
 * 确保输出目录存在
 */
function ensureOutputDir() {
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    console.log(`✅ Created output directory: ${OUTPUT_DIR}`);
  }
}

/**
 * 生成报告文件名
 */
function generateFilename(): string {
  const timestamp = Date.now();
  const date = new Date(timestamp).toISOString().split('T')[0];
  return `${REPORT_PREFIX}-${date}-${timestamp}.json`;
}

/**
 * 收集性能数据
 */
async function collectPerformanceData(method: 'manual' | 'auto' = 'manual'): Promise<PerformanceSnapshot> {
  const timestamp = Date.now();
  const date = new Date(timestamp).toISOString();

  console.log(`\n🔍 [${date}] 正在收集性能数据...`);

  const snapshot: PerformanceSnapshot = {
    timestamp,
    date,
    environment: {
      nodeEnv: process.env.NODE_ENV || 'development',
      collectMethod: method,
    },
  };

  // 注: 这个脚本需要在浏览器环境中运行才能访问 localStorage 和 window.__PERFORMANCE__
  // 在 Node.js 中只能生成空快照，实际数据收集需要通过浏览器端脚本
  console.log('⚠️  注意: 此脚本在 Node.js 环境中运行，无法直接访问浏览器数据');
  console.log('💡 请使用浏览器控制台中的 window.__PERFORMANCE__.export() 导出数据');

  return snapshot;
}

/**
 * 保存快照到文件
 */
function saveSnapshot(snapshot: PerformanceSnapshot): string {
  ensureOutputDir();
  const filename = generateFilename();
  const filepath = path.join(OUTPUT_DIR, filename);

  fs.writeFileSync(filepath, JSON.stringify(snapshot, null, 2), 'utf-8');

  console.log(`✅ 性能快照已保存: ${filepath}`);
  console.log(`📊 数据大小: ${(JSON.stringify(snapshot).length / 1024).toFixed(2)} KB`);

  return filepath;
}

/**
 * 列出所有已收集的快照
 */
function listSnapshots(): string[] {
  ensureOutputDir();

  const files = fs.readdirSync(OUTPUT_DIR)
    .filter(file => file.startsWith(REPORT_PREFIX) && file.endsWith('.json'))
    .sort();

  console.log(`\n📁 已收集的性能快照 (${files.length} 个):`);
  files.forEach((file, index) => {
    const filepath = path.join(OUTPUT_DIR, file);
    const stat = fs.statSync(filepath);
    const size = (stat.size / 1024).toFixed(2);
    console.log(`  ${index + 1}. ${file} (${size} KB)`);
  });

  return files.map(file => path.join(OUTPUT_DIR, file));
}

/**
 * 主函数
 */
async function main() {
  const args = process.argv.slice(2);
  const isWatch = args.includes('--watch');
  const isList = args.includes('--list');

  console.log('🚀 性能数据收集工具 v1.0');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  if (isList) {
    listSnapshots();
    return;
  }

  // 手动收集一次
  const snapshot = await collectPerformanceData(isWatch ? 'auto' : 'manual');
  saveSnapshot(snapshot);

  // 定时收集模式
  if (isWatch) {
    console.log('\n⏱️  进入定时收集模式（每小时收集一次）');
    console.log('   按 Ctrl+C 停止收集\n');

    setInterval(async () => {
      const snapshot = await collectPerformanceData('auto');
      saveSnapshot(snapshot);
    }, 60 * 60 * 1000); // 每小时
  } else {
    console.log('\n💡 提示:');
    console.log('  • 在浏览器控制台运行: window.__PERFORMANCE__.export()');
    console.log('  • 复制输出并保存到 docs/performance-reports/ 目录');
    console.log('  • 使用 --watch 参数启用定时收集');
    console.log('  • 使用 --list 参数列出所有快照\n');
  }
}

// 运行脚本
if (require.main === module) {
  main().catch(console.error);
}

export { collectPerformanceData, saveSnapshot, listSnapshots };
