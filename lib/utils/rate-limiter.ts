/**
 * API 限流工具
 *
 * 基于IP地址的简单限流实现
 * 使用内存存储（生产环境建议使用Redis）
 */

interface RateLimitRecord {
  count: number; // 请求计数
  resetTime: number; // 重置时间（时间戳）
}

/**
 * 内存存储（生产环境应该使用Redis）
 * Key: IP地址 + 端点路径
 * Value: { count, resetTime }
 */
const rateLimitStore = new Map<string, RateLimitRecord>();

/**
 * 清理过期记录（定期执行）
 */
function cleanupExpiredRecords() {
  const now = Date.now();
  for (const [key, record] of rateLimitStore.entries()) {
    if (record.resetTime < now) {
      rateLimitStore.delete(key);
    }
  }
}

// 每5分钟清理一次过期记录
setInterval(cleanupExpiredRecords, 5 * 60 * 1000);

export interface RateLimitConfig {
  windowMs: number; // 时间窗口（毫秒）
  maxRequests: number; // 最大请求次数
}

export interface RateLimitResult {
  allowed: boolean; // 是否允许请求
  remaining: number; // 剩余请求次数
  resetTime: number; // 重置时间（时间戳）
  retryAfter?: number; // 重试等待时间（秒）
}

/**
 * 检查是否超过限流
 *
 * @param identifier - 唯一标识符（通常是IP地址）
 * @param endpoint - API端点路径
 * @param config - 限流配置
 * @returns 限流结果
 */
export function checkRateLimit(
  identifier: string,
  endpoint: string,
  config: RateLimitConfig
): RateLimitResult {
  const key = `${identifier}:${endpoint}`;
  const now = Date.now();

  // 获取或创建记录
  let record = rateLimitStore.get(key);

  // 如果记录不存在或已过期，创建新记录
  if (!record || record.resetTime < now) {
    record = {
      count: 0,
      resetTime: now + config.windowMs,
    };
    rateLimitStore.set(key, record);
  }

  // 增加请求计数
  record.count++;

  // 计算剩余请求次数
  const remaining = Math.max(0, config.maxRequests - record.count);

  // 判断是否允许请求
  const allowed = record.count <= config.maxRequests;

  // 如果超限，计算重试等待时间
  const retryAfter = allowed ? undefined : Math.ceil((record.resetTime - now) / 1000);

  return {
    allowed,
    remaining,
    resetTime: record.resetTime,
    retryAfter,
  };
}

/**
 * 从请求中获取客户端IP地址
 *
 * 支持多种代理头部
 */
export function getClientIP(request: Request): string {
  // 尝试从各种头部获取真实IP
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    // x-forwarded-for 可能包含多个IP，取第一个
    return forwardedFor.split(',')[0].trim();
  }

  const realIP = request.headers.get('x-real-ip');
  if (realIP) {
    return realIP.trim();
  }

  // 如果都没有，返回默认值（这种情况下限流会应用于所有请求）
  // 在生产环境中应该配置正确的代理头部
  return 'unknown';
}

/**
 * 重置某个标识符的限流记录
 *
 * 用于测试或管理员手动重置
 */
export function resetRateLimit(identifier: string, endpoint: string): void {
  const key = `${identifier}:${endpoint}`;
  rateLimitStore.delete(key);
}

/**
 * 获取当前限流统计信息
 *
 * 用于监控和调试
 */
export function getRateLimitStats(): {
  totalRecords: number;
  activeRecords: number;
} {
  const now = Date.now();
  let activeCount = 0;

  for (const record of rateLimitStore.values()) {
    if (record.resetTime >= now) {
      activeCount++;
    }
  }

  return {
    totalRecords: rateLimitStore.size,
    activeRecords: activeCount,
  };
}
