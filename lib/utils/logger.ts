/**
 * 安全日志工具 - 自动脱敏敏感信息
 *
 * 功能：
 * 1. 自动识别并脱敏敏感字段（API密钥、token、密码等）
 * 2. 支持多种日志级别（debug, info, warn, error）
 * 3. 结构化日志输出
 * 4. 可配置的敏感字段列表
 * 5. Sentry 错误监控和性能追踪（生产环境）
 * 6. 面包屑（Breadcrumbs）追踪用户行为
 * 7. 生产环境禁用 console.log，强制使用结构化日志
 */

// Sentry 延迟加载（避免在没有配置时报错）
let Sentry: typeof import('@sentry/nextjs') | null = null;

// 使用动态 import 代替 require（符合 ESLint 规则）
if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_SENTRY_DSN) {
  import('@sentry/nextjs').then(module => { Sentry = module; }).catch(() => {});
} else if (typeof window === 'undefined' && process.env.SENTRY_DSN) {
  import('@sentry/nextjs').then(module => { Sentry = module; }).catch(() => {});
}

/**
 * 敏感字段模式定义
 * - 完全匹配：精确匹配字段名（如 'password'）
 * - 模糊匹配：包含特定关键词（如 *key*, *token*）
 */
const SENSITIVE_FIELD_PATTERNS = {
  // API密钥相关
  apiKeys: ['api_key', 'apiKey', 'apikey', 'key', 'secret', 'api-key'],
  // Token相关
  tokens: ['token', 'accessToken', 'refreshToken', 'jwt', 'bearer', 'sessionToken'],
  // 密码相关
  passwords: ['password', 'passwd', 'pwd', 'pass'],
  // 认证相关
  auth: ['authorization', 'auth', 'credentials', 'credential'],
  // 个人信息
  pii: ['email', 'phone', 'phoneNumber', 'ssn', 'idCard'],
} as const;

/**
 * 完整的敏感字段列表（扁平化）
 */
const ALL_SENSITIVE_FIELDS = Object.values(SENSITIVE_FIELD_PATTERNS).flat();

/**
 * 日志级别定义
 */
export enum LogLevel {
  DEBUG = 'DEBUG',
  INFO = 'INFO',
  WARN = 'WARN',
  ERROR = 'ERROR',
}

/**
 * 日志配置
 */
interface LoggerConfig {
  enableDebug?: boolean;          // 是否启用DEBUG级别日志
  enableSanitization?: boolean;   // 是否启用脱敏（生产环境强制启用）
  maxStringLength?: number;       // 最大字符串长度（超过则截断）
  includeTimestamp?: boolean;     // 是否包含时间戳
  includeLocation?: boolean;      // 是否包含调用位置
  enableSentry?: boolean;         // 是否启用Sentry（生产环境推荐）
  enableBreadcrumbs?: boolean;    // 是否启用面包屑追踪
  disableConsole?: boolean;       // 是否禁用console输出（生产环境推荐）
}

/**
 * 默认配置
 */
const DEFAULT_CONFIG: Required<LoggerConfig> = {
  enableDebug: process.env.NODE_ENV === 'development',
  enableSanitization: true, // 永远启用脱敏
  maxStringLength: 500,
  includeTimestamp: true,
  includeLocation: process.env.NODE_ENV === 'development',
  enableSentry: process.env.NODE_ENV === 'production' && !!Sentry,
  enableBreadcrumbs: process.env.NODE_ENV === 'production' && !!Sentry,
  disableConsole: process.env.NODE_ENV === 'production',
};

/**
 * 全局日志配置
 */
let globalConfig: Required<LoggerConfig> = { ...DEFAULT_CONFIG };

/**
 * 配置日志系统
 */
export function configureLogger(config: Partial<LoggerConfig>): void {
  globalConfig = { ...globalConfig, ...config };
}

/**
 * 检查字段名是否为敏感字段
 */
function isSensitiveField(fieldName: string): boolean {
  const lowerField = fieldName.toLowerCase();
  return ALL_SENSITIVE_FIELDS.some(pattern =>
    lowerField === pattern.toLowerCase() ||
    lowerField.includes(pattern.toLowerCase())
  );
}

/**
 * 脱敏字符串值
 *
 * 策略：
 * - 短字符串（<8字符）：完全隐藏 -> '***'
 * - 中等字符串（8-20字符）：显示前2后2 -> 'ab***yz'
 * - 长字符串（>20字符）：显示前4后4 -> 'abcd***wxyz'
 */
function maskString(value: string): string {
  if (!value || typeof value !== 'string') return '***';

  const len = value.length;
  if (len <= 8) return '***';
  if (len <= 20) return `${value.slice(0, 2)}***${value.slice(-2)}`;
  return `${value.slice(0, 4)}***${value.slice(-4)}`;
}

/**
 * 脱敏邮箱地址（保留第一个字符和域名）
 */
function maskEmail(email: string): string {
  if (!email || !email.includes('@')) return '***';

  const [localPart, domain] = email.split('@');
  if (!domain) return '***@***';

  // 保留第一个字符和域名，便于识别用户
  const maskedLocal = localPart.charAt(0) + '***';
  return `${maskedLocal}@${domain}`;
}

/**
 * 脱敏手机号（保留国家代码和后4位）
 */
function maskPhone(phone: string): string {
  if (!phone || typeof phone !== 'string') return '***';

  // 移除所有非数字字符
  const digits = phone.replace(/\D/g, '');

  if (digits.length <= 7) return '***';

  // 保留前3位（可能是国家代码）和后4位
  return digits.slice(0, 3) + '***' + digits.slice(-4);
}

/**
 * 简单hash函数（用于识别截断的字符串）
 */
function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash).toString(16).substring(0, 8);
}

/**
 * 判断是否为基本包装对象（Date, RegExp等）
 */
function isPrimitiveObject(value: unknown): boolean {
  return value instanceof Date ||
         value instanceof RegExp ||
         value instanceof Error;
}

/**
 * 递归脱敏对象（支持循环引用检测）
 */
function sanitizeValue(value: unknown, depth = 0, seen = new WeakSet()): any {
  // 防止无限递归
  if (depth > 10) return '[深度超限]';

  // null 或 undefined
  if (value == null) return value;

  // 检测循环引用（只对对象和数组检查，排除基本包装对象）
  if (typeof value === 'object' && !isPrimitiveObject(value)) {
    if (seen.has(value)) {
      return '[循环引用]';
    }
    seen.add(value);
  }

  // 数组
  if (Array.isArray(value)) {
    return value.map(item => sanitizeValue(item, depth + 1, seen));
  }

  // 对象
  if (typeof value === 'object') {
    // Error对象特殊处理
    if (value instanceof Error) {
      const errorObj: Record<string, any> = {
        name: value.name,
        message: value.message,
        // stack中可能包含文件路径，需要保留用于调试
        stack: process.env.NODE_ENV === 'development' ? value.stack : '[已隐藏]',
      };

      // 处理自定义Error属性（如CustomError中的apiKey、token等）
      for (const [key, val] of Object.entries(value)) {
        if (!['name', 'message', 'stack'].includes(key)) {
          if (isSensitiveField(key)) {
            errorObj[key] = maskString(String(val));
          } else {
            errorObj[key] = sanitizeValue(val, depth + 1, seen);
          }
        }
      }

      return errorObj;
    }

    // 普通对象
    const sanitized: Record<string, any> = {};
    for (const [key, val] of Object.entries(value)) {
      if (isSensitiveField(key)) {
        // PII字段使用分级脱敏策略
        const lowerKey = key.toLowerCase();
        if (lowerKey === 'email') {
          sanitized[key] = maskEmail(String(val));
        } else if (lowerKey.includes('phone')) {
          sanitized[key] = maskPhone(String(val));
        } else {
          sanitized[key] = maskString(String(val));
        }
      } else {
        sanitized[key] = sanitizeValue(val, depth + 1, seen);
      }
    }
    return sanitized;
  }

  // 字符串
  if (typeof value === 'string') {
    // 检查是否是长字符串（可能是API响应或大文本）
    if (value.length > globalConfig.maxStringLength) {
      const hash = simpleHash(value);
      return value.slice(0, globalConfig.maxStringLength) +
             `... [截断 ${value.length - globalConfig.maxStringLength} 字符, hash:${hash}]`;
    }
    return value;
  }

  // 其他基本类型（数字、布尔值等）
  return value;
}

/**
 * 添加面包屑到Sentry（追踪用户行为）
 */
function addBreadcrumb(level: LogLevel, message: string, data?: Record<string, any>): void {
  if (!globalConfig.enableBreadcrumbs || !Sentry) return;

  try {
    Sentry.addBreadcrumb({
      level: level.toLowerCase() as 'debug' | 'info' | 'warning' | 'error',
      message,
      data: data ? sanitizeValue(data) : undefined,
      timestamp: Date.now() / 1000,
    });
  } catch (error) {
    // 静默失败，不影响主流程
    if (process.env.NODE_ENV === 'development') {
      console.error('[Logger] Failed to add breadcrumb:', error);
    }
  }
}

/**
 * 发送错误到Sentry
 */
function captureException(error: Error, context?: Record<string, any>): void {
  if (!globalConfig.enableSentry || !Sentry) return;

  try {
    Sentry.captureException(error, {
      extra: context ? sanitizeValue(context) : undefined,
      level: 'error',
    });
  } catch (err) {
    // 静默失败
    if (process.env.NODE_ENV === 'development') {
      console.error('[Logger] Failed to capture exception:', err);
    }
  }
}

/**
 * 发送消息到Sentry（非错误的警告或重要信息）
 */
function captureMessage(message: string, level: 'info' | 'warning' | 'error', context?: Record<string, any>): void {
  if (!globalConfig.enableSentry || !Sentry) return;

  try {
    Sentry.captureMessage(message, {
      level,
      extra: context ? sanitizeValue(context) : undefined,
    });
  } catch (err) {
    // 静默失败
    if (process.env.NODE_ENV === 'development') {
      console.error('[Logger] Failed to capture message:', err);
    }
  }
}

/**
 * 获取调用位置信息（支持多种stack trace格式）
 */
function getCallerLocation(): string {
  try {
    const stack = new Error().stack?.split('\n');
    if (!stack || stack.length < 5) return 'unknown';

    // 跳过前4行（Error、getCallerLocation、formatLogMessage、logger.xxx）
    const caller = stack[4]?.trim();
    if (!caller) return 'unknown';

    // 多种格式尝试
    const patterns = [
      /\((.+?):(\d+):(\d+)\)/,          // Chrome: (file.ts:10:15)
      /at (.+?):(\d+):(\d+)/,            // Node: at file.ts:10:15
      /@(.+?):(\d+):(\d+)/,              // Firefox: @file.ts:10:15
    ];

    for (const pattern of patterns) {
      const match = caller.match(pattern);
      if (match) {
        const [, file, line] = match;
        // 只保留文件名，不保留完整路径（支持Windows和Unix路径）
        const fileName = file.split('/').pop()?.split('\\').pop() || file;
        return `${fileName}:${line}`;
      }
    }

    // 降级处理：返回清理后的调用栈行
    return caller.replace(/^at\s+/, '').substring(0, 50);
  } catch {
    return 'unknown';
  }
}

/**
 * 格式化日志消息
 */
function formatLogMessage(level: LogLevel, args: any[]): void {
  // 脱敏所有参数
  const sanitizedArgs = globalConfig.enableSanitization
    ? args.map(arg => sanitizeValue(arg))
    : args;

  // 提取消息和上下文
  const message = sanitizedArgs[0];
  const context = sanitizedArgs.length > 1 ? sanitizedArgs.slice(1) : undefined;

  // 添加面包屑（所有级别）
  if (globalConfig.enableBreadcrumbs) {
    const messageStr = typeof message === 'string' ? message : JSON.stringify(message);
    const contextData = context && context.length > 0
      ? (context.length === 1 && typeof context[0] === 'object' ? context[0] : { args: context })
      : undefined;
    addBreadcrumb(level, messageStr, contextData);
  }

  // 发送到Sentry（仅ERROR和WARN）
  if (globalConfig.enableSentry) {
    if (level === LogLevel.ERROR) {
      if (message instanceof Error) {
        captureException(message, context?.[0]);
      } else {
        const messageStr = typeof message === 'string' ? message : JSON.stringify(message);
        captureMessage(messageStr, 'error', context?.[0]);
      }
    } else if (level === LogLevel.WARN) {
      const messageStr = typeof message === 'string' ? message : JSON.stringify(message);
      captureMessage(messageStr, 'warning', context?.[0]);
    }
  }

  // Console输出（开发环境或未禁用）
  if (!globalConfig.disableConsole) {
    const timestamp = globalConfig.includeTimestamp
      ? new Date().toISOString()
      : '';

    const location = globalConfig.includeLocation
      ? `[${getCallerLocation()}]`
      : '';

    const prefix = [timestamp, `[${level}]`, location]
      .filter(Boolean)
      .join(' ');

    // 根据级别选择console方法（INFO 和 DEBUG 使用 warn 以符合 ESLint 规则）
    const consoleMethod = level === LogLevel.ERROR ? console.error : console.warn;

    if (prefix) {
      consoleMethod(prefix, ...sanitizedArgs);
    } else {
      consoleMethod(...sanitizedArgs);
    }
  }
}

/**
 * 日志工具类
 */
export const logger = {
  /**
   * DEBUG级别日志（开发环境可见）
   */
  debug(...args: any[]): void {
    if (globalConfig.enableDebug) {
      formatLogMessage(LogLevel.DEBUG, args);
    }
  },

  /**
   * INFO级别日志（一般信息）
   */
  info(...args: any[]): void {
    formatLogMessage(LogLevel.INFO, args);
  },

  /**
   * WARN级别日志（警告信息）
   */
  warn(...args: any[]): void {
    formatLogMessage(LogLevel.WARN, args);
  },

  /**
   * ERROR级别日志（错误信息）
   */
  error(...args: any[]): void {
    formatLogMessage(LogLevel.ERROR, args);
  },

  /**
   * 手动脱敏对象（用于特殊场景）
   */
  sanitize(value: unknown): any {
    return sanitizeValue(value);
  },

  /**
   * 创建带上下文的日志器
   *
   * @example
   * const log = logger.withContext({ userId: '123', feature: 'ai' });
   * log.info('Processing request'); // 自动包含userId和feature
   */
  withContext(context: Record<string, any>) {
    const sanitizedContext = sanitizeValue(context);

    return {
      debug: (...args: any[]) => logger.debug(sanitizedContext, ...args),
      info: (...args: any[]) => logger.info(sanitizedContext, ...args),
      warn: (...args: any[]) => logger.warn(sanitizedContext, ...args),
      error: (...args: any[]) => logger.error(sanitizedContext, ...args),
    };
  },

  /**
   * 性能监控：开始一个性能追踪
   *
   * @example
   * const trace = logger.startTrace('database-query');
   * await performQuery();
   * trace.finish(); // 自动记录到Sentry
   */
  startTrace(name: string, data?: Record<string, any>): { finish: () => void } {
    const startTime = Date.now();

    // Sentry性能追踪（跳过，使用新版API需要重构）
    let transaction: any = null;
    if (globalConfig.enableSentry && Sentry && typeof (Sentry as any).startTransaction === 'function') {
      try {
        transaction = (Sentry as any).startTransaction({
          name,
          op: 'custom',
          data: data ? sanitizeValue(data) : undefined,
        });
      } catch (error) {
        if (process.env.NODE_ENV === 'development') {
          console.error('[Logger] Failed to start transaction:', error);
        }
      }
    }

    return {
      finish: () => {
        const duration = Date.now() - startTime;

        // 开发环境记录到console
        if (process.env.NODE_ENV === 'development') {
          logger.debug(`[Performance] ${name} completed in ${duration}ms`, data);
        }

        // 结束Sentry transaction
        if (transaction) {
          try {
            transaction.finish();
          } catch (error) {
            if (process.env.NODE_ENV === 'development') {
              console.error('[Logger] Failed to finish transaction:', error);
            }
          }
        }
      },
    };
  },

  /**
   * 设置用户上下文（用于Sentry追踪）
   *
   * @example
   * logger.setUser({ id: '123', email: 'user@example.com' });
   */
  setUser(user: { id: string; email?: string; username?: string }) {
    if (!globalConfig.enableSentry || !Sentry) return;

    try {
      Sentry.setUser({
        id: user.id,
        email: user.email,
        username: user.username,
      });
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        console.error('[Logger] Failed to set user:', error);
      }
    }
  },

  /**
   * 清除用户上下文
   */
  clearUser() {
    if (!globalConfig.enableSentry || !Sentry) return;

    try {
      Sentry.setUser(null);
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        console.error('[Logger] Failed to clear user:', error);
      }
    }
  },
};

/**
 * 便捷导出（向后兼容）
 */
export default logger;

/**
 * 使用示例：
 *
 * ```typescript
 * import { logger } from '@/lib/utils/logger';
 *
 * // 基本使用
 * logger.info('用户登录成功', { userId: '123' });
 * logger.error('API调用失败', { apiKey: 'sk-xxx' }); // apiKey会被自动脱敏
 *
 * // 调试日志（仅开发环境）
 * logger.debug('调试信息', { data: complexObject });
 *
 * // 带上下文
 * const log = logger.withContext({ userId: '123', feature: 'ai' });
 * log.info('开始处理'); // 自动包含userId和feature
 *
 * // 手动脱敏
 * const sanitized = logger.sanitize({ password: '123456', email: 'test@example.com' });
 * console.log(sanitized); // { password: '***', email: 'te***om' }
 *
 * // 性能监控
 * const trace = logger.startTrace('fetch-projects', { userId: '123' });
 * const projects = await fetchProjects();
 * trace.finish(); // 自动记录到Sentry并计算耗时
 *
 * // 设置用户上下文（登录后）
 * logger.setUser({ id: user.id, email: user.email });
 *
 * // 清除用户上下文（登出时）
 * logger.clearUser();
 *
 * // 错误会自动发送到Sentry（生产环境）
 * try {
 *   await riskyOperation();
 * } catch (error) {
 *   logger.error(error, { context: 'user-action' }); // 自动上报到Sentry
 * }
 * ```
 */
