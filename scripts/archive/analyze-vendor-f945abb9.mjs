#!/usr/bin/env node

/**
 * 深度分析 vendor-f945abb9 chunk 的组成
 * 识别大型依赖和优化机会
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// vendor chunk 文件路径
const VENDOR_CHUNK_PATH = path.join(
  __dirname,
  '../.next/static/chunks/vendor-f945abb9-a0315529c0ae0f6f.js'
);

// 常见库的特征模式
const LIBRARY_PATTERNS = {
  // UI 框架
  'react': /react[\\\/]|__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED|ReactDOM/,
  'react-dom': /react-dom[\\\/]|__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED/,
  '@radix-ui': /@radix-ui[\\\/]|radix-ui/,

  // 状态管理
  'zustand': /zustand[\\\/]|create\(.*useBoundStore/,
  'immer': /immer[\\\/]|produceWithPatches|enablePatches/,
  'jotai': /jotai[\\\/]|atom\(/,

  // 数据处理
  'date-fns': /date-fns[\\\/]|formatDistance|parseISO/,
  'lodash': /lodash[\\\/]|_\..*\(/,
  'ramda': /ramda[\\\/]|R\./,

  // Markdown 和编辑器
  'react-markdown': /react-markdown[\\\/]|ReactMarkdown/,
  'remark': /remark[\\\/]|unified/,
  'rehype': /rehype[\\\/]|hast/,
  'tiptap': /@tiptap[\\\/]|prosemirror/,
  'prosemirror': /prosemirror[\\\/]|EditorState|Transaction/,
  'monaco-editor': /monaco-editor[\\\/]|monaco\./,

  // 图表和可视化
  'recharts': /recharts[\\\/]|ResponsiveContainer/,
  'd3': /d3[\\\/]|d3\./,
  'chart.js': /chart\.js[\\\/]|Chart\./,

  // 拖拽
  '@dnd-kit': /@dnd-kit[\\\/]|useDraggable|useDroppable/,
  'react-beautiful-dnd': /react-beautiful-dnd[\\\/]|DragDropContext/,

  // 表单和验证
  'react-hook-form': /react-hook-form[\\\/]|useForm|Controller/,
  'zod': /zod[\\\/]|z\.object|ZodSchema/,
  'yup': /yup[\\\/]|yup\./,

  // 工具库
  'clsx': /clsx[\\\/]|clsx\(/,
  'class-variance-authority': /class-variance-authority[\\\/]|cva\(/,
  'tailwind-merge': /tailwind-merge[\\\/]|twMerge/,

  // 其他
  'framer-motion': /framer-motion[\\\/]|motion\./,
  'lucide-react': /lucide-react[\\\/]|LucideIcon/,
};

// 代码模式分析
const CODE_PATTERNS = {
  'JSX/React': /jsx|createElement|Fragment/g,
  'Hooks': /useState|useEffect|useCallback|useMemo|useRef/g,
  'Event Handlers': /onClick|onChange|onSubmit|addEventListener/g,
  'DOM Operations': /document\.|window\.|querySelector/g,
  'Async Operations': /async |await |Promise\(/g,
  'Error Handling': /try\s*\{|catch\s*\(/g,
  'Object Spread': /\.\.\./g,
  'Arrow Functions': /=>\s*[{\(]/g,
  'Template Literals': /`.*?\$\{/g,
  'Destructuring': /const\s*\{|let\s*\{|var\s*\{/g,
};

function analyzeVendorChunk() {
  console.log('🔍 开始分析 vendor-f945abb9 chunk...\n');

  // 读取 chunk 文件
  if (!fs.existsSync(VENDOR_CHUNK_PATH)) {
    console.error('❌ 错误: 找不到 vendor chunk 文件');
    console.error(`   路径: ${VENDOR_CHUNK_PATH}`);
    return;
  }

  const content = fs.readFileSync(VENDOR_CHUNK_PATH, 'utf-8');
  const sizeKB = (content.length / 1024).toFixed(2);
  const sizeGzip = Math.round(content.length / 3); // 粗略估计 gzip 后大小

  console.log(`📦 文件信息:`);
  console.log(`   大小: ${sizeKB} KB (未压缩)`);
  console.log(`   估计 gzip: ~${(sizeGzip / 1024).toFixed(2)} KB\n`);

  // 检测库
  console.log('📚 检测到的库:\n');
  const detectedLibraries = [];

  for (const [libName, pattern] of Object.entries(LIBRARY_PATTERNS)) {
    const matches = content.match(pattern);
    if (matches) {
      const count = matches.length;
      detectedLibraries.push({ name: libName, count });
    }
  }

  // 按引用次数排序
  detectedLibraries.sort((a, b) => b.count - a.count);

  if (detectedLibraries.length > 0) {
    detectedLibraries.forEach(({ name, count }) => {
      console.log(`   ✓ ${name.padEnd(30)} (${count} 次引用)`);
    });
  } else {
    console.log('   未检测到已知库');
  }

  // 代码模式分析
  console.log('\n🔬 代码模式分析:\n');
  for (const [pattern, regex] of Object.entries(CODE_PATTERNS)) {
    const matches = content.match(regex);
    if (matches) {
      console.log(`   ${pattern.padEnd(25)} ${matches.length} 次`);
    }
  }

  // 模块分析 (通过 webpack module 标记)
  console.log('\n📦 模块结构分析:\n');
  const moduleMatches = content.match(/\d+:\s*function\s*\(/g);
  if (moduleMatches) {
    console.log(`   检测到 ${moduleMatches.length} 个 webpack 模块`);
  }

  // 字符串长度分析
  const longStrings = content.match(/"[^"]{200,}"/g);
  if (longStrings && longStrings.length > 0) {
    console.log(`   发现 ${longStrings.length} 个长字符串 (>200 字符)`);
    console.log(`   最长字符串: ${Math.max(...longStrings.map(s => s.length))} 字符`);
  }

  // 查找重复模式
  console.log('\n🔄 重复代码检测:\n');
  const functionPatterns = content.match(/function\s+\w+\s*\([^)]*\)\s*\{/g);
  if (functionPatterns) {
    const uniqueFunctions = new Set(functionPatterns);
    const duplicates = functionPatterns.length - uniqueFunctions.size;
    if (duplicates > 0) {
      console.log(`   检测到 ${duplicates} 个重复的函数声明`);
    }
  }

  // 估算可优化空间
  console.log('\n💡 优化建议:\n');

  const hasMarkdown = detectedLibraries.some(lib =>
    ['react-markdown', 'remark', 'rehype'].includes(lib.name)
  );
  const hasTiptap = detectedLibraries.some(lib =>
    ['tiptap', 'prosemirror'].includes(lib.name)
  );
  const hasDateFns = detectedLibraries.some(lib => lib.name === 'date-fns');
  const hasLodash = detectedLibraries.some(lib => lib.name === 'lodash');

  let potentialSavings = 0;

  if (hasMarkdown) {
    console.log('   1. Markdown 库懒加载优化');
    console.log('      • 将 react-markdown, remark, rehype 按需加载');
    console.log('      • 预期减少: ~80-100 KB');
    potentialSavings += 90;
  }

  if (hasTiptap) {
    console.log('   2. Tiptap/ProseMirror 编辑器优化');
    console.log('      • 已实施懒加载,检查是否有遗漏');
    console.log('      • 预期额外减少: ~20-30 KB');
    potentialSavings += 25;
  }

  if (hasDateFns) {
    console.log('   3. date-fns 优化');
    console.log('      • 使用 babel-plugin-date-fns 按需导入');
    console.log('      • 预期减少: ~30-50 KB');
    potentialSavings += 40;
  }

  if (hasLodash) {
    console.log('   4. Lodash 优化');
    console.log('      • 使用 lodash-es 或按需导入');
    console.log('      • 预期减少: ~40-60 KB');
    potentialSavings += 50;
  }

  if (longStrings && longStrings.length > 10) {
    console.log('   5. 字符串优化');
    console.log('      • 检查是否有内联的 base64 或大型 JSON');
    console.log('      • 考虑外部化或压缩');
    console.log(`      • 预期减少: ~${Math.round(longStrings.length * 0.5)} KB`);
    potentialSavings += Math.round(longStrings.length * 0.5);
  }

  console.log(`\n📊 总计预期优化空间: ~${potentialSavings} KB (${((potentialSavings / parseFloat(sizeKB)) * 100).toFixed(1)}%)\n`);

  // 生成详细报告
  const report = {
    file: 'vendor-f945abb9-a0315529c0ae0f6f.js',
    size: { kb: parseFloat(sizeKB), estimatedGzip: sizeGzip / 1024 },
    libraries: detectedLibraries,
    codePatterns: Object.keys(CODE_PATTERNS).reduce((acc, key) => {
      const matches = content.match(CODE_PATTERNS[key]);
      acc[key] = matches ? matches.length : 0;
      return acc;
    }, {}),
    modules: moduleMatches ? moduleMatches.length : 0,
    longStrings: longStrings ? longStrings.length : 0,
    potentialSavings: potentialSavings,
    timestamp: new Date().toISOString(),
  };

  // 保存报告
  const reportPath = path.join(__dirname, '../docs/perf/vendor-f945abb9-analysis.json');
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

  console.log(`✅ 详细报告已保存到: ${reportPath}\n`);
}

// 执行分析
analyzeVendorChunk();
