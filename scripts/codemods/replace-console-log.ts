/**
 * JSCodeshift Transform: 将 console.log/warn/error 替换为 logger 调用
 *
 * 使用方法:
 * ```bash
 * npx jscodeshift -t scripts/codemods/replace-console-log.ts <目标目录或文件>
 *
 * # 示例
 * npx jscodeshift -t scripts/codemods/replace-console-log.ts lib/services/
 * npx jscodeshift -t scripts/codemods/replace-console-log.ts app/api/
 * ```
 *
 * 转换规则:
 * - console.log(...)   → logger.info(...)
 * - console.debug(...) → logger.debug(...)
 * - console.warn(...)  → logger.warn(...)
 * - console.error(...) → logger.error(...)
 *
 * 自动添加 import:
 * import { logger } from '@/lib/utils/logger';
 */

import type {
  API,
  FileInfo,
  Options,
  ImportDeclaration,
  CallExpression,
} from 'jscodeshift';

export default function transform(
  file: FileInfo,
  api: API,
  options: Options
): string | null {
  const j = api.jscodeshift;
  const root = j(file.source);

  let hasChanges = false;

  // 查找所有 console.xxx 调用
  const consoleCallPaths = root.find(j.CallExpression, {
    callee: {
      type: 'MemberExpression',
      object: { name: 'console' },
      property: { type: 'Identifier' },
    },
  });

  // 如果没有找到 console 调用，直接返回
  if (consoleCallPaths.length === 0) {
    return null;
  }

  // 替换 console 调用
  consoleCallPaths.forEach((path) => {
    const { node } = path;
    const callee = node.callee as any;
    const method = callee.property.name;

    // 映射关系
    const methodMap: Record<string, string> = {
      log: 'info',
      debug: 'debug',
      info: 'info',
      warn: 'warn',
      error: 'error',
    };

    const loggerMethod = methodMap[method];

    // 只替换支持的方法
    if (loggerMethod) {
      // 创建新的 logger 调用
      const newCallee = j.memberExpression(
        j.identifier('logger'),
        j.identifier(loggerMethod)
      );

      // 保留原参数
      const newCall = j.callExpression(newCallee, node.arguments);

      // 替换节点
      j(path).replaceWith(newCall);
      hasChanges = true;
    }
  });

  // 如果有更改，确保文件顶部有 logger 导入
  if (hasChanges) {
    // 检查是否已存在 logger 导入
    const loggerImports = root.find(j.ImportDeclaration, {
      source: { value: '@/lib/utils/logger' },
    });

    if (loggerImports.length === 0) {
      // 添加 logger 导入
      const importStatement = j.importDeclaration(
        [j.importSpecifier(j.identifier('logger'))],
        j.literal('@/lib/utils/logger')
      );

      // 查找第一个 import 语句
      const firstImport = root.find(j.ImportDeclaration).at(0);

      if (firstImport.length > 0) {
        // 在第一个 import 之前插入
        firstImport.insertBefore(importStatement);
      } else {
        // 如果没有 import，在文件开头插入
        const body = root.get().value.program.body;
        body.unshift(importStatement);
      }
    } else {
      // 检查现有导入是否包含 logger
      const hasLoggerSpecifier = loggerImports
        .find(j.ImportSpecifier, {
          imported: { name: 'logger' },
        })
        .length > 0;

      if (!hasLoggerSpecifier) {
        // 添加 logger 到现有导入
        loggerImports.forEach((path) => {
          const { node } = path;
          if (node.specifiers) {
            node.specifiers.push(j.importSpecifier(j.identifier('logger')));
          }
        });
      }
    }

    return root.toSource({
      quote: 'single',
      trailingComma: true,
    });
  }

  return null;
}

// jscodeshift parser 配置
export const parser = 'tsx';
