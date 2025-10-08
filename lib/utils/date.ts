/**
 * 日期格式化工具函数
 *
 * 提供统一的日期格式化方法，确保整个应用的日期显示一致性
 *
 * 使用 date-fns 而非原生 API 的原因：
 * - 避免服务器端渲染（SSR）和客户端水合（CSR）时的时区不一致
 * - 提供更可预测的格式化行为
 * - 更好的 TypeScript 类型支持
 *
 * 时区处理：
 * - 支持用户时区感知的日期计算
 * - 服务器端使用用户提供的时区偏移量调整日期
 */

import { format } from 'date-fns';
import { zhCN } from 'date-fns/locale';

/**
 * 获取用户时区感知的当前日期（开始时间）
 *
 * @param timezoneOffset 用户时区偏移量（分钟），例如：中国 = -480，埃及 = -120
 * @returns 用户时区的当天开始时间（00:00:00）
 *
 * @example
 * ```ts
 * // 用户在中国（UTC+8）
 * getUserTimezoneDate(-480) // 返回用户所在时区的今天 00:00:00
 *
 * // 用户在埃及（UTC+2）
 * getUserTimezoneDate(-120) // 返回用户所在时区的今天 00:00:00
 * ```
 */
export function getUserTimezoneDate(timezoneOffset: number): Date {
  // 获取 UTC 时间
  const now = new Date();

  // 计算用户时区的时间
  // timezoneOffset 是负数（例如 UTC+8 = -480）
  // 需要减去偏移量来得到用户时区的时间
  const userTime = new Date(now.getTime() - timezoneOffset * 60 * 1000);

  // 设置为当天开始时间（00:00:00）
  userTime.setUTCHours(0, 0, 0, 0);

  return userTime;
}

/**
 * 获取用户时区感知的日期范围
 *
 * @param timezoneOffset 用户时区偏移量（分钟）
 * @param daysBefore 往前推几天（默认 0）
 * @param daysAfter 往后推几天（默认 0）
 * @returns { startDate, endDate } 日期范围
 *
 * @example
 * ```ts
 * // 获取最近30天 + 未来7天的日期范围
 * const { startDate, endDate } = getUserDateRange(-480, 30, 7);
 * ```
 */
export function getUserDateRange(
  timezoneOffset: number,
  daysBefore: number = 0,
  daysAfter: number = 0
): { startDate: Date; endDate: Date } {
  const userNow = getUserTimezoneDate(timezoneOffset);

  const startDate = new Date(userNow);
  startDate.setUTCDate(startDate.getUTCDate() - daysBefore);

  const endDate = new Date(userNow);
  endDate.setUTCDate(endDate.getUTCDate() + daysAfter);
  endDate.setUTCHours(23, 59, 59, 999); // 设置为当天结束时间

  return { startDate, endDate };
}

/**
 * 格式化为完整的中文日期字符串
 *
 * @param date 要格式化的日期，默认为当前日期
 * @returns 格式化后的日期字符串，例如："2025年10月5日 星期六"
 *
 * @example
 * ```ts
 * formatFullDate() // "2025年10月5日 星期六"
 * formatFullDate(new Date('2025-01-01')) // "2025年1月1日 星期三"
 * ```
 */
export function formatFullDate(date: Date = new Date()): string {
  return format(date, 'yyyy年M月d日 EEEE', { locale: zhCN });
}

/**
 * 格式化为简短的中文日期字符串（不含星期）
 *
 * @param date 要格式化的日期，默认为当前日期
 * @returns 格式化后的日期字符串，例如："2025年10月5日"
 *
 * @example
 * ```ts
 * formatShortDate() // "2025年10月5日"
 * formatShortDate(new Date('2025-01-01')) // "2025年1月1日"
 * ```
 */
export function formatShortDate(date: Date = new Date()): string {
  return format(date, 'yyyy年M月d日', { locale: zhCN });
}

/**
 * 格式化为紧凑的数字日期字符串
 *
 * @param date 要格式化的日期，默认为当前日期
 * @returns 格式化后的日期字符串，例如："2025/10/05"
 *
 * @example
 * ```ts
 * formatCompactDate() // "2025/10/05"
 * formatCompactDate(new Date('2025-01-01')) // "2025/01/01"
 * ```
 */
export function formatCompactDate(date: Date = new Date()): string {
  return format(date, 'yyyy/MM/dd');
}

/**
 * 格式化为时间字符串
 *
 * @param date 要格式化的日期，默认为当前日期
 * @returns 格式化后的时间字符串，例如："14:30:00"
 *
 * @example
 * ```ts
 * formatTime() // "14:30:00"
 * formatTime(new Date('2025-01-01 09:05:30')) // "09:05:30"
 * ```
 */
export function formatTime(date: Date = new Date()): string {
  return format(date, 'HH:mm:ss');
}

/**
 * 格式化为完整的日期时间字符串
 *
 * @param date 要格式化的日期，默认为当前日期
 * @returns 格式化后的日期时间字符串，例如："2025年10月5日 14:30:00"
 *
 * @example
 * ```ts
 * formatDateTime() // "2025年10月5日 14:30:00"
 * formatDateTime(new Date('2025-01-01 09:05:30')) // "2025年1月1日 09:05:30"
 * ```
 */
export function formatDateTime(date: Date = new Date()): string {
  return format(date, 'yyyy年M月d日 HH:mm:ss', { locale: zhCN });
}
