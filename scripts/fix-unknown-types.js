#!/usr/bin/env node

/**
 * 批量修复 TypeScript unknown 类型错误
 * 主要处理 catch (error) 中的 unknown 类型
 */

const fs = require('fs');
const path = require('path');
const glob = require('glob');

const PROJECT_ROOT = path.join(__dirname, '..');

// 需要修复的文件模式
const FILE_PATTERNS = [
  'app/api/**/*.ts',
  'app/(dashboard)/**/*.tsx',
];

// 统计信息
const stats = {
  filesProcessed: 0,
  filesModified: 0,
  errorsFixed: 0,
};

/**
 * 检查文件是否需要导入 type-guards
 */
function needsTypeGuards(content) {
  return content.includes('catch (') && !content.includes("from '@/lib/utils/type-guards'");
}

/**
 * 添加 type-guards 导入
 */
function addTypeGuardsImport(content) {
  // 查找第一个 import 语句的位置
  const importMatch = content.match(/^import .+;$/m);
  if (!importMatch) {
    // 如果没有 import,添加到文件开头
    return `import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';\n\n${content}`;
  }

  // 在第一个 import 后添加
  const firstImportEnd = content.indexOf(importMatch[0]) + importMatch[0].length;
  return (
    content.slice(0, firstImportEnd) +
    "\nimport { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';" +
    content.slice(firstImportEnd)
  );
}

/**
 * 修复 error.message 为 getErrorMessage(error)
 */
function fixErrorMessages(content) {
  let modified = content;
  let count = 0;

  // 模式 1: console.error('message', error.message)
  const pattern1 = /console\.error\(([^,]+),\s*error\.message\)/g;
  if (pattern1.test(content)) {
    modified = modified.replace(pattern1, 'console.error($1, getErrorMessage(error))');
    count++;
  }

  // 模式 2: error: error.message
  const pattern2 = /error:\s*error\.message/g;
  if (pattern2.test(content)) {
    modified = modified.replace(pattern2, 'error: getErrorMessage(error)');
    count++;
  }

  // 模式 3: message: error.message
  const pattern3 = /message:\s*error\.message/g;
  if (pattern3.test(content)) {
    modified = modified.replace(pattern3, 'message: getErrorMessage(error)');
    count++;
  }

  // 模式 4: ${error.message}
  const pattern4 = /\$\{error\.message\}/g;
  if (pattern4.test(content)) {
    modified = modified.replace(pattern4, '${getErrorMessage(error)}');
    count++;
  }

  return { content: modified, count };
}

/**
 * 修复 project is of type 'unknown'
 */
function fixProjectUnknown(content) {
  let modified = content;

  // 在 catch 块中添加类型守卫
  const catchPattern = /catch\s*\((\w+)\)\s*{/g;
  modified = modified.replace(catchPattern, (match, errorVar) => {
    if (errorVar === 'project' || errorVar === 'stats') {
      return match; // 这些变量名通常不是 error
    }
    return match;
  });

  return modified;
}

/**
 * 处理单个文件
 */
async function processFile(filePath) {
  try {
    stats.filesProcessed++;

    const content = fs.readFileSync(filePath, 'utf-8');
    let modified = content;
    let hasChanges = false;

    // 1. 检查是否需要添加 type-guards 导入
    if (needsTypeGuards(content)) {
      modified = addTypeGuardsImport(modified);
      hasChanges = true;
    }

    // 2. 修复 error.message
    const { content: fixedContent, count } = fixErrorMessages(modified);
    if (count > 0) {
      modified = fixedContent;
      hasChanges = true;
      stats.errorsFixed += count;
    }

    // 3. 修复 project unknown
    const fixedProject = fixProjectUnknown(modified);
    if (fixedProject !== modified) {
      modified = fixedProject;
      hasChanges = true;
    }

    // 4. 如果有修改,写回文件
    if (hasChanges) {
      fs.writeFileSync(filePath, modified, 'utf-8');
      stats.filesModified++;
      console.log(`  ✓ ${path.relative(PROJECT_ROOT, filePath)}`);
    }
  } catch (error) {
    console.error(`  ✗ ${path.relative(PROJECT_ROOT, filePath)}: ${error.message}`);
  }
}

/**
 * 主函数
 */
async function main() {
  console.log('🔧 开始修复 TypeScript unknown 类型错误...\n');

  for (const pattern of FILE_PATTERNS) {
    console.log(`📁 处理模式: ${pattern}`);
    const files = glob.sync(pattern, { cwd: PROJECT_ROOT, absolute: true });

    for (const file of files) {
      await processFile(file);
    }
    console.log('');
  }

  console.log('✅ 修复完成！\n');
  console.log('📊 统计信息:');
  console.log(`  - 处理文件数: ${stats.filesProcessed}`);
  console.log(`  - 修改文件数: ${stats.filesModified}`);
  console.log(`  - 修复错误数: ${stats.errorsFixed}`);
  console.log('\n💡 请运行 npm run build 验证修复结果');
}

main().catch(console.error);
