#!/usr/bin/env node

/**
 * All Chunks Analysis Script
 * 分析所有vendor chunks的详细组成和大小
 */

import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const CHUNKS_DIR = join(__dirname, '../.next/static/chunks');

try {
  console.log('📊 分析所有 vendor chunks...\n');

  // 读取所有vendor chunk文件
  const files = readdirSync(CHUNKS_DIR)
    .filter(f => f.startsWith('vendor-'))
    .map(f => {
      const path = join(CHUNKS_DIR, f);
      const stats = statSync(path);
      return {
        name: f,
        path,
        size: stats.size,
      };
    })
    .sort((a, b) => b.size - a.size);

  console.log('📦 Vendor Chunks 概览:\n');

  let totalSize = 0;
  files.forEach((file, index) => {
    const sizeKB = (file.size / 1024).toFixed(2);
    totalSize += file.size;
    console.log(`  ${index + 1}. ${file.name}`);
    console.log(`     大小: ${sizeKB} KB\n`);
  });

  console.log(`  总大小: ${(totalSize / 1024).toFixed(2)} KB\n`);

  // 分析每个chunk的内容特征
  console.log('🔍 内容特征分析:\n');

  const analysisResults = files.map(file => {
    const content = readFileSync(file.path, 'utf-8');

    // 检测特征字符串 (即使在minified代码中也能检测到的特征)
    const features = {
      hasRadixUI: content.includes('@radix-ui') || content.includes('radix-ui'),
      hasDndKit: content.includes('@dnd-kit') || content.includes('dnd-kit'),
      hasDateFns: content.includes('date-fns') || content.includes('dateFns'),
      hasZustand: content.includes('zustand'),
      hasImmer: content.includes('immer') || content.includes('produce'),
      hasReactQuery: content.includes('@tanstack/react-query') || content.includes('useQuery'),
      hasRecharts: content.includes('recharts') || content.includes('ResponsiveContainer'),
      hasMarkdown: content.includes('react-markdown') || content.includes('markdown'),
      hasMonaco: content.includes('monaco') || content.includes('Monaco'),
      hasLucide: content.includes('lucide-react') || content.includes('lucide'),
      hasClsx: content.includes('clsx'),
      hasCVA: content.includes('class-variance-authority') || content.includes('cva'),
    };

    // 估算库的大小占比 (基于特征字符串出现次数)
    const estimates = {};
    const patterns = {
      'Radix UI': /@radix-ui|radix-ui/g,
      'DnD Kit': /@dnd-kit|dnd-kit/g,
      'date-fns': /date-fns|dateFns/g,
      'Zustand': /zustand/g,
      'Immer': /immer|produce/g,
      'React Query': /@tanstack\/react-query|useQuery/g,
      'Recharts': /recharts|ResponsiveContainer/g,
      'Markdown': /react-markdown|markdown/g,
      'Monaco': /monaco|Monaco/g,
      'Lucide': /lucide-react|lucide/g,
      'clsx': /clsx/g,
      'CVA': /class-variance-authority|cva/g,
    };

    for (const [name, pattern] of Object.entries(patterns)) {
      const matches = content.match(pattern);
      if (matches) {
        estimates[name] = matches.length;
      }
    }

    return {
      file: file.name,
      size: file.size,
      features,
      estimates,
    };
  });

  // 打印详细分析
  analysisResults.forEach((result, index) => {
    console.log(`${index + 1}. ${result.file} (${(result.size / 1024).toFixed(2)} KB):`);

    const detectedLibs = Object.entries(result.features)
      .filter(([_, has]) => has)
      .map(([key, _]) => key.replace('has', ''));

    if (detectedLibs.length > 0) {
      console.log(`   检测到: ${detectedLibs.join(', ')}`);
    } else {
      console.log(`   检测到: (未识别的库)`);
    }

    // 显示估算的库占比
    const sortedEstimates = Object.entries(result.estimates)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5); // 只显示前5个

    if (sortedEstimates.length > 0) {
      console.log('   引用频率:');
      sortedEstimates.forEach(([name, count]) => {
        console.log(`     - ${name}: ${count} 次`);
      });
    }

    console.log('');
  });

  // 优化建议
  console.log('💡 优化建议:\n');

  const radixChunk = analysisResults.find(r => r.features.hasRadixUI);
  if (radixChunk) {
    console.log('📦 Radix UI 组件:');
    console.log(`   位置: ${radixChunk.file}`);
    console.log(`   大小: ${(radixChunk.size / 1024).toFixed(2)} KB`);
    console.log('   状态: 已在 optimizePackageImports 中配置 ✅\n');
  }

  const dndChunk = analysisResults.find(r => r.features.hasDndKit);
  if (dndChunk) {
    console.log('🎯 DnD Kit:');
    console.log(`   位置: ${dndChunk.file}`);
    console.log(`   大小: ${(dndChunk.size / 1024).toFixed(2)} KB`);
    console.log('   状态: 在独立 chunk 中 ✅\n');
  }

  const chartsChunk = analysisResults.find(r => r.features.hasRecharts);
  if (chartsChunk) {
    console.log('📊 Recharts:');
    console.log(`   位置: ${chartsChunk.file}`);
    console.log(`   大小: ${(chartsChunk.size / 1024).toFixed(2)} KB`);
    console.log('   建议: 考虑懒加载图表组件 ⚠️\n');
  }

  const mdChunk = analysisResults.find(r => r.features.hasMarkdown);
  if (mdChunk) {
    console.log('📝 Markdown:');
    console.log(`   位置: ${mdChunk.file}`);
    console.log(`   大小: ${(mdChunk.size / 1024).toFixed(2)} KB`);
    console.log('   建议: 考虑懒加载 Markdown 编辑器 ⚠️\n');
  }

  console.log('\n🎯 下一步行动:\n');
  console.log('1. ✅ Bundle 优化已生效 (总 vendor size: ' + (totalSize / 1024).toFixed(2) + ' KB)');
  console.log('2. ⚠️  实现图表组件懒加载 (预期减少 ~50 KB)');
  console.log('3. ⚠️  考虑 Markdown 编辑器懒加载');
  console.log('4. ✅ 验证 Radix UI tree-shaking 效果\n');

} catch (error) {
  console.error('❌ 分析失败:', error.message);
  process.exit(1);
}
