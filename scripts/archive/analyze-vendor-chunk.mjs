#!/usr/bin/env node

/**
 * Vendor Chunk Analysis Script
 * 分析 vendor-8cbd2506 chunk 的详细组成
 */

import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const CHUNK_FILE = join(__dirname, '../.next/static/chunks/vendor-8cbd2506-ca5bc7ceeeb63186.js');

try {
  console.log('📊 分析 vendor-8cbd2506 chunk...\n');

  const content = readFileSync(CHUNK_FILE, 'utf-8');

  // 统计信息
  const stats = {
    totalSize: Buffer.byteLength(content, 'utf-8'),
    lines: content.split('\n').length,
  };

  console.log('📦 Chunk基础信息:');
  console.log(`  文件大小: ${(stats.totalSize / 1024).toFixed(2)} KB`);
  console.log(`  代码行数: ${stats.lines.toLocaleString()}\n`);

  // 分析包含的库
  console.log('🔍 检测包含的库...\n');

  const libraries = [
    // UI框架
    { name: '@radix-ui/react-dialog', pattern: /@radix-ui\/react-dialog/g },
    { name: '@radix-ui/react-dropdown-menu', pattern: /@radix-ui\/react-dropdown-menu/g },
    { name: '@radix-ui/react-select', pattern: /@radix-ui\/react-select/g },
    { name: '@radix-ui/react-popover', pattern: /@radix-ui\/react-popover/g },
    { name: '@radix-ui/react-tooltip', pattern: /@radix-ui\/react-tooltip/g },
    { name: '@radix-ui/react-tabs', pattern: /@radix-ui\/react-tabs/g },
    { name: '@radix-ui/react-alert-dialog', pattern: /@radix-ui\/react-alert-dialog/g },
    { name: '@radix-ui/react-checkbox', pattern: /@radix-ui\/react-checkbox/g },
    { name: '@radix-ui/react-radio-group', pattern: /@radix-ui\/react-radio-group/g },
    { name: '@radix-ui/react-switch', pattern: /@radix-ui\/react-switch/g },
    { name: '@radix-ui/react-slider', pattern: /@radix-ui\/react-slider/g },

    // DnD
    { name: '@dnd-kit/core', pattern: /@dnd-kit\/core/g },
    { name: '@dnd-kit/sortable', pattern: /@dnd-kit\/sortable/g },
    { name: '@dnd-kit/utilities', pattern: /@dnd-kit\/utilities/g },

    // 日期处理
    { name: 'date-fns', pattern: /date-fns/g },

    // 状态管理
    { name: 'zustand', pattern: /zustand/g },
    { name: '@tanstack/react-query', pattern: /@tanstack\/react-query/g },
    { name: 'immer', pattern: /immer/g },

    // 图表
    { name: 'recharts', pattern: /recharts/g },

    // Markdown
    { name: 'react-markdown', pattern: /react-markdown/g },
    { name: '@uiw/react-md-editor', pattern: /@uiw\/react-md-editor/g },

    // 工具库
    { name: 'clsx', pattern: /clsx/g },
    { name: 'class-variance-authority', pattern: /class-variance-authority/g },
    { name: 'lucide-react', pattern: /lucide-react/g },
  ];

  const detected = [];

  for (const lib of libraries) {
    const matches = content.match(lib.pattern);
    if (matches) {
      detected.push({
        name: lib.name,
        occurrences: matches.length,
      });
    }
  }

  // 按出现次数排序
  detected.sort((a, b) => b.occurrences - a.occurrences);

  console.log('✅ 检测到的库 (按引用次数排序):');
  detected.forEach((lib, index) => {
    console.log(`  ${index + 1}. ${lib.name}: ${lib.occurrences} 次引用`);
  });

  console.log('\n💡 优化建议:\n');

  // Radix UI 分析
  const radixLibs = detected.filter(lib => lib.name.startsWith('@radix-ui'));
  if (radixLibs.length > 0) {
    console.log('📦 Radix UI 组件:');
    console.log(`  检测到 ${radixLibs.length} 个组件`);
    console.log(`  总引用次数: ${radixLibs.reduce((sum, lib) => sum + lib.occurrences, 0)}`);
    console.log('  建议: 已在 optimizePackageImports 中配置,应该已优化 ✅\n');
  }

  // DnD Kit 分析
  const dndLibs = detected.filter(lib => lib.name.startsWith('@dnd-kit'));
  if (dndLibs.length > 0) {
    console.log('🎯 DnD Kit:');
    console.log(`  检测到 ${dndLibs.length} 个模块`);
    console.log(`  总引用次数: ${dndLibs.reduce((sum, lib) => sum + lib.occurrences, 0)}`);
    console.log('  建议: 在独立chunk中 (dndkit-chunk),已优化 ✅\n');
  }

  // 图表库分析
  const chartsLib = detected.find(lib => lib.name === 'recharts');
  if (chartsLib) {
    console.log('📊 Recharts:');
    console.log(`  引用次数: ${chartsLib.occurrences}`);
    console.log('  建议: 考虑懒加载图表组件 ⚠️\n');
  }

  // Markdown 编辑器分析
  const mdLibs = detected.filter(lib =>
    lib.name === 'react-markdown' || lib.name === '@uiw/react-md-editor'
  );
  if (mdLibs.length > 0) {
    console.log('📝 Markdown 编辑器:');
    mdLibs.forEach(lib => {
      console.log(`  ${lib.name}: ${lib.occurrences} 次引用`);
    });
    console.log('  建议: Monaco Editor已懒加载,Markdown编辑器考虑懒加载 ⚠️\n');
  }

  console.log('\n🎯 下一步行动:\n');
  console.log('1. 分析 vendor-f945abb9 chunk (308 KB)');
  console.log('2. 实现图表组件懒加载');
  console.log('3. 验证 Radix UI tree-shaking 效果');
  console.log('4. 考虑 Markdown 编辑器懒加载\n');

} catch (error) {
  console.error('❌ 分析失败:', error.message);
  process.exit(1);
}
