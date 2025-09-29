#!/usr/bin/env node

/**
 * Bundle分析脚本
 * 分析包体积、依赖关系和优化建议
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// ANSI颜色代码
const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  bold: '\x1b[1m',
};

function colorize(text, color) {
  return `${colors[color]}${text}${colors.reset}`;
}

function formatSize(bytes) {
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }

  return `${size.toFixed(2)} ${units[unitIndex]}`;
}

function analyzeDependencies() {
  console.log(colorize('\n📦 分析项目依赖...', 'cyan'));

  const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  const dependencies = { ...packageJson.dependencies, ...packageJson.devDependencies };

  // 大型依赖包识别
  const heavyDeps = [
    'next',
    'react',
    'react-dom',
    '@radix-ui/react-dialog',
    '@radix-ui/react-dropdown-menu',
    '@radix-ui/react-select',
    'monaco-editor',
    'recharts',
    'gantt-task-react',
    '@dnd-kit/core',
    'lucide-react'
  ];

  const installedHeavyDeps = heavyDeps.filter(dep => dependencies[dep]);

  console.log(colorize(`总依赖数量: ${Object.keys(dependencies).length}`, 'white'));
  console.log(colorize(`重型依赖包: ${installedHeavyDeps.length}`, 'yellow'));

  installedHeavyDeps.forEach(dep => {
    console.log(`  • ${colorize(dep, 'magenta')}: ${dependencies[dep]}`);
  });

  return {
    totalDeps: Object.keys(dependencies).length,
    heavyDeps: installedHeavyDeps.length,
  };
}

function analyzeNodeModules() {
  console.log(colorize('\n📁 分析 node_modules 大小...', 'cyan'));

  try {
    const size = execSync('du -sh node_modules 2>/dev/null || echo "0KB node_modules"', { encoding: 'utf8' });
    const sizeMatch = size.match(/(\d+\.?\d*)(.*?)\s/);
    if (sizeMatch) {
      console.log(colorize(`node_modules 大小: ${sizeMatch[1]}${sizeMatch[2]}`, 'white'));
      return { size: sizeMatch[0].trim() };
    }
  } catch (error) {
    console.log(colorize('无法获取 node_modules 大小', 'yellow'));
  }

  return { size: '未知' };
}

function analyzeSourceCode() {
  console.log(colorize('\n💻 分析源码结构...', 'cyan'));

  const stats = {
    components: 0,
    pages: 0,
    apis: 0,
    hooks: 0,
    stores: 0,
    totalFiles: 0,
  };

  function countFiles(dir, type) {
    try {
      const files = fs.readdirSync(dir, { withFileTypes: true });
      let count = 0;

      files.forEach(file => {
        if (file.isDirectory() && !file.name.startsWith('.')) {
          count += countFiles(path.join(dir, file.name), type);
        } else if (file.isFile() && (file.name.endsWith('.tsx') || file.name.endsWith('.ts'))) {
          count++;
          stats.totalFiles++;
        }
      });

      return count;
    } catch (error) {
      return 0;
    }
  }

  stats.components = countFiles('components', 'component');
  stats.pages = countFiles('app', 'page');
  stats.hooks = countFiles('hooks', 'hook');
  stats.stores = countFiles('store', 'store');

  // API文件单独统计
  try {
    const apiFiles = fs.readdirSync('app/api', { recursive: true, withFileTypes: true });
    stats.apis = apiFiles.filter(file => file.isFile() && file.name === 'route.ts').length;
  } catch (error) {
    stats.apis = 0;
  }

  console.log(colorize(`组件文件: ${stats.components}`, 'white'));
  console.log(colorize(`页面文件: ${stats.pages}`, 'white'));
  console.log(colorize(`API文件: ${stats.apis}`, 'white'));
  console.log(colorize(`Hooks: ${stats.hooks}`, 'white'));
  console.log(colorize(`Stores: ${stats.stores}`, 'white'));
  console.log(colorize(`总计: ${stats.totalFiles} 个TS/TSX文件`, 'bold'));

  return stats;
}

function generateOptimizationSuggestions(depStats, nodeModulesStats, sourceStats) {
  console.log(colorize('\n🚀 优化建议:', 'green'));

  const suggestions = [];

  // 依赖优化建议
  if (depStats.heavyDeps > 5) {
    suggestions.push('考虑使用更轻量的依赖替代方案');
  }

  // 组件优化建议
  if (sourceStats.components > 50) {
    suggestions.push('组件数量较多，建议实施更多的动态导入');
  }

  // Bundle优化建议
  suggestions.push('使用 Next.js Bundle Analyzer 进行详细分析');
  suggestions.push('实施代码分割和懒加载');
  suggestions.push('移除未使用的依赖');

  // 性能优化建议
  if (depStats.totalDeps > 50) {
    suggestions.push('审查并移除不必要的依赖包');
  }

  suggestions.forEach((suggestion, index) => {
    console.log(`  ${index + 1}. ${colorize(suggestion, 'yellow')}`);
  });

  return suggestions;
}

function generateReport(depStats, nodeModulesStats, sourceStats, suggestions) {
  const report = {
    timestamp: new Date().toISOString(),
    analysis: {
      dependencies: depStats,
      nodeModules: nodeModulesStats,
      sourceCode: sourceStats,
    },
    suggestions,
    score: calculatePerformanceScore(depStats, sourceStats),
  };

  const reportPath = 'bundle-analysis-report.json';
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

  console.log(colorize(`\n📊 分析报告已保存到: ${reportPath}`, 'green'));
  return report;
}

function calculatePerformanceScore(depStats, sourceStats) {
  let score = 100;

  // 依赖包评分
  if (depStats.heavyDeps > 8) score -= 20;
  else if (depStats.heavyDeps > 5) score -= 10;

  // 文件数量评分
  if (sourceStats.totalFiles > 100) score -= 15;
  else if (sourceStats.totalFiles > 50) score -= 8;

  // 组件数量评分
  if (sourceStats.components > 80) score -= 10;
  else if (sourceStats.components > 50) score -= 5;

  return Math.max(score, 0);
}

function showPerformanceScore(score) {
  console.log(colorize('\n📈 性能评分:', 'cyan'));

  let color = 'green';
  let level = '优秀';

  if (score < 60) {
    color = 'red';
    level = '需要优化';
  } else if (score < 80) {
    color = 'yellow';
    level = '良好';
  }

  console.log(`  ${colorize(`${score}/100`, color)} - ${colorize(level, color)}`);
}

// 主分析流程
function main() {
  console.log(colorize('🔍 项目包体积分析工具', 'bold'));
  console.log(colorize('================================', 'cyan'));

  try {
    const depStats = analyzeDependencies();
    const nodeModulesStats = analyzeNodeModules();
    const sourceStats = analyzeSourceCode();
    const suggestions = generateOptimizationSuggestions(depStats, nodeModulesStats, sourceStats);

    const report = generateReport(depStats, nodeModulesStats, sourceStats, suggestions);
    showPerformanceScore(report.score);

    console.log(colorize('\n✨ 分析完成！', 'green'));

    // 如果评分低于80，提供额外建议
    if (report.score < 80) {
      console.log(colorize('\n💡 推荐执行以下命令进行优化:', 'yellow'));
      console.log('  npm run build');
      console.log('  npx @next/bundle-analyzer');
    }

  } catch (error) {
    console.error(colorize(`❌ 分析失败: ${error.message}`, 'red'));
    process.exit(1);
  }
}

// 执行分析
if (require.main === module) {
  main();
}

module.exports = {
  analyzeDependencies,
  analyzeNodeModules,
  analyzeSourceCode,
  generateOptimizationSuggestions,
};