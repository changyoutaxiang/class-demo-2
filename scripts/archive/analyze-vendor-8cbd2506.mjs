#!/usr/bin/env node

/**
 * vendor-8cbd2506 Chunk 深度分析脚本
 *
 * 目标: 分析 429 KB vendor chunk 的组成,识别优化机会
 *
 * 分析内容:
 * 1. 文件大小和压缩率
 * 2. 库和模块识别 (特别是 Radix UI)
 * 3. 代码模式分析
 * 4. 优化潜力评估
 */

import { readFileSync, existsSync, readdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// 配置
const CHUNK_NAME = 'vendor-8cbd2506';
const CHUNK_PATH = join(__dirname, '../.next/static/chunks');

// 库识别模式
const LIBRARY_PATTERNS = {
  'radix-ui': /@radix-ui[\\\/]|RadixUI|radix/i,
  'react-query': /@tanstack[\\\/]react-query|useQuery|useMutation/,
  'react-hook-form': /react-hook-form|useForm|Controller/,
  'date-fns': /date-fns[\\\/]|addDays|format|parseISO/,
  'zod': /zod[\\\/]|z\.object|z\.string/,
  'zustand': /zustand[\\\/]|create\(.*=>|useStore/,
  'immer': /immer[\\\/]|produce\(|draft\./,
  'clsx': /clsx[\\\/]|classnames/,
  'lucide-react': /lucide-react[\\\/]|LucideIcon/,
  'recharts': /recharts[\\\/]|LineChart|BarChart/,
  'react-dropzone': /react-dropzone[\\\/]|useDropzone/,
  'sonner': /sonner[\\\/]|toast\.|Toaster/,
};

// Radix UI 组件模式
const RADIX_COMPONENTS = {
  'AlertDialog': /@radix-ui[\\\/]react-alert-dialog/,
  'Avatar': /@radix-ui[\\\/]react-avatar/,
  'Checkbox': /@radix-ui[\\\/]react-checkbox/,
  'Collapsible': /@radix-ui[\\\/]react-collapsible/,
  'Dialog': /@radix-ui[\\\/]react-dialog/,
  'DropdownMenu': /@radix-ui[\\\/]react-dropdown-menu/,
  'Label': /@radix-ui[\\\/]react-label/,
  'Popover': /@radix-ui[\\\/]react-popover/,
  'Progress': /@radix-ui[\\\/]react-progress/,
  'RadioGroup': /@radix-ui[\\\/]react-radio-group/,
  'ScrollArea': /@radix-ui[\\\/]react-scroll-area/,
  'Select': /@radix-ui[\\\/]react-select/,
  'Separator': /@radix-ui[\\\/]react-separator/,
  'Slider': /@radix-ui[\\\/]react-slider/,
  'Slot': /@radix-ui[\\\/]react-slot/,
  'Switch': /@radix-ui[\\\/]react-switch/,
  'Tabs': /@radix-ui[\\\/]react-tabs/,
  'Tooltip': /@radix-ui[\\\/]react-tooltip/,
};

function findChunkFile() {
  const files = [];

  try {
    const chunkFiles = readdirSync(CHUNK_PATH);

    for (const file of chunkFiles) {
      if (file.includes(CHUNK_NAME) && file.endsWith('.js')) {
        files.push(join(CHUNK_PATH, file));
      }
    }
  } catch (error) {
    console.error('❌ 读取 chunk 目录失败:', error.message);
    process.exit(1);
  }

  return files[0];
}

function analyzeChunk(filePath) {
  console.log('🔍 开始分析 vendor-8cbd2506...\n');

  if (!existsSync(filePath)) {
    console.error('❌ Chunk 文件不存在:', filePath);
    process.exit(1);
  }

  // 读取文件
  const content = readFileSync(filePath, 'utf-8');
  const stats = {
    size: content.length,
    lines: content.split('\n').length,
    libraries: {},
    radixComponents: {},
    patterns: {
      imports: 0,
      exports: 0,
      functions: 0,
      classes: 0,
    }
  };

  console.log('📊 基本信息:');
  console.log(`   文件大小: ${(stats.size / 1024).toFixed(2)} KB`);
  console.log(`   行数: ${stats.lines.toLocaleString()}`);
  console.log('');

  // 库识别
  console.log('📚 库识别结果:');
  for (const [lib, pattern] of Object.entries(LIBRARY_PATTERNS)) {
    const matches = content.match(new RegExp(pattern, 'g'));
    if (matches && matches.length > 0) {
      stats.libraries[lib] = matches.length;
      console.log(`   ✅ ${lib}: ${matches.length} 处引用`);
    }
  }
  console.log('');

  // Radix UI 组件详细分析
  console.log('🎨 Radix UI 组件分析:');
  let radixTotal = 0;
  for (const [component, pattern] of Object.entries(RADIX_COMPONENTS)) {
    const matches = content.match(new RegExp(pattern, 'g'));
    if (matches && matches.length > 0) {
      stats.radixComponents[component] = matches.length;
      radixTotal += matches.length;
      console.log(`   ✅ ${component}: ${matches.length} 处引用`);
    }
  }

  if (radixTotal === 0) {
    console.log('   ⚠️  未检测到 Radix UI 组件引用');
  } else {
    console.log(`   📊 Radix UI 总引用: ${radixTotal} 处`);
  }
  console.log('');

  // 代码模式分析
  console.log('🔍 代码模式分析:');
  stats.patterns.imports = (content.match(/import\s+/g) || []).length;
  stats.patterns.exports = (content.match(/export\s+/g) || []).length;
  stats.patterns.functions = (content.match(/function\s+\w+/g) || []).length;
  stats.patterns.classes = (content.match(/class\s+\w+/g) || []).length;

  console.log(`   Import 语句: ${stats.patterns.imports}`);
  console.log(`   Export 语句: ${stats.patterns.exports}`);
  console.log(`   函数定义: ${stats.patterns.functions}`);
  console.log(`   类定义: ${stats.patterns.classes}`);
  console.log('');

  // 长字符串分析
  console.log('📝 长字符串分析:');
  const longStrings = content.match(/"[^"]{200,}"|'[^']{200,}'/g) || [];
  console.log(`   长字符串 (>200 字符): ${longStrings.length}`);
  if (longStrings.length > 0) {
    const longest = longStrings.reduce((a, b) => a.length > b.length ? a : b);
    console.log(`   最长字符串: ${longest.length} 字符`);
  }
  console.log('');

  return stats;
}

function estimateOptimization(stats) {
  console.log('💡 优化潜力评估:\n');

  const recommendations = [];

  // Radix UI 优化建议
  const radixComponents = Object.keys(stats.radixComponents);
  if (radixComponents.length > 0) {
    const lowFrequency = radixComponents.filter(
      comp => stats.radixComponents[comp] < 5
    );

    if (lowFrequency.length > 0) {
      const potential = Math.floor(stats.size * 0.15 / 1024); // 估算 15%
      recommendations.push({
        type: 'Radix UI 懒加载',
        components: lowFrequency,
        potential: `~${potential} KB`,
        priority: 'HIGH',
        description: `${lowFrequency.length} 个低频组件可以懒加载`
      });
    }
  }

  // 状态管理库优化
  if (stats.libraries.zustand && stats.libraries.immer) {
    const potential = Math.floor(stats.size * 0.08 / 1024); // 估算 8%
    recommendations.push({
      type: '状态管理优化',
      components: ['Zustand', 'Immer'],
      potential: `~${potential} KB`,
      priority: 'MEDIUM',
      description: '评估是否所有场景都需要 Immer'
    });
  }

  // date-fns 优化
  if (stats.libraries['date-fns']) {
    const potential = Math.floor(stats.size * 0.05 / 1024); // 估算 5%
    recommendations.push({
      type: 'date-fns 优化',
      components: ['date-fns'],
      potential: `~${potential} KB`,
      priority: 'LOW',
      description: '减少导入的日期函数数量'
    });
  }

  // 输出建议
  if (recommendations.length === 0) {
    console.log('   ℹ️  未发现明显的优化机会');
    console.log('   💡 建议进行更深入的代码审查');
  } else {
    let totalPotential = 0;
    recommendations.forEach((rec, index) => {
      console.log(`   ${index + 1}. ${rec.type} [${rec.priority}]`);
      console.log(`      预期收益: ${rec.potential}`);
      console.log(`      说明: ${rec.description}`);
      if (rec.components) {
        console.log(`      涉及组件: ${rec.components.join(', ')}`);
      }
      console.log('');

      // 计算总潜力
      const kb = parseInt(rec.potential.match(/\d+/)[0]);
      totalPotential += kb;
    });

    console.log(`   📊 总优化潜力: ~${totalPotential} KB`);
  }

  return recommendations;
}

function generateReport(stats, recommendations) {
  const report = {
    timestamp: new Date().toISOString(),
    chunk: CHUNK_NAME,
    size: {
      bytes: stats.size,
      kb: (stats.size / 1024).toFixed(2),
      mb: (stats.size / 1024 / 1024).toFixed(2),
    },
    libraries: stats.libraries,
    radixComponents: stats.radixComponents,
    patterns: stats.patterns,
    recommendations: recommendations,
  };

  // 保存 JSON 报告
  const reportPath = join(__dirname, `../docs/perf/vendor-8cbd2506-analysis.json`);
  writeFileSync(reportPath, JSON.stringify(report, null, 2));

  console.log('\n📄 分析报告已保存:');
  console.log(`   ${reportPath}`);
}

// 主函数
function main() {
  try {
    const chunkFile = findChunkFile();

    if (!chunkFile) {
      console.error('❌ 未找到 vendor-8cbd2506 chunk 文件');
      console.log('💡 请先运行 npm run build 生成 chunk 文件');
      process.exit(1);
    }

    console.log(`📁 分析文件: ${chunkFile}\n`);

    const stats = analyzeChunk(chunkFile);
    const recommendations = estimateOptimization(stats);
    generateReport(stats, recommendations);

    console.log('\n✅ 分析完成!');

  } catch (error) {
    console.error('❌ 分析失败:', error);
    process.exit(1);
  }
}

main();
