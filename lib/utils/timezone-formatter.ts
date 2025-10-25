import { format, formatDistanceToNow } from 'date-fns'
import { zhCN } from 'date-fns/locale'
import { formatInTimeZone, toZonedTime } from 'date-fns-tz'
import type { TimezoneFormatType, TimezoneFormatOptions } from '@/types/timezone'

/**
 * 时区感知的日期格式化工具
 *
 * 统一替换所有 toLocaleString/toLocaleDateString 调用
 * 支持自动时区转换和多种格式输出
 */

/**
 * 统一的时区感知格式化函数
 *
 * @param date - 日期字符串或 Date 对象
 * @param type - 格式类型 (full, date, time, datetime, compact, relative)
 * @param options - 格式化选项 (timezone, locale)
 * @returns 格式化后的日期字符串
 *
 * @example
 * // 本地时间格式化
 * formatWithTimezone(new Date(), 'datetime')
 * // => "2025年10月14日 20:30:00"
 *
 * // 指定时区格式化
 * formatWithTimezone(new Date(), 'datetime', { timezone: 'America/New_York' })
 * // => "2025年10月14日 08:30:00" (UTC+8 20:30 → UTC-4 08:30)
 *
 * // 相对时间
 * formatWithTimezone(new Date(), 'relative')
 * // => "刚刚" 或 "3分钟前"
 */
export function formatWithTimezone(
  date: string | Date,
  type: TimezoneFormatType = 'datetime',
  options?: TimezoneFormatOptions
): string {
  const { timezone, locale = zhCN } = options || {}
  const dateObj = typeof date === 'string' ? new Date(date) : date

  // 验证日期有效性
  if (!dateObj || isNaN(dateObj.getTime())) {
    console.error('[formatWithTimezone] Invalid date:', date)
    return '无效日期'
  }

  if (!timezone) {
    // 无时区指定，使用本地时间
    return formatLocal(dateObj, type, locale)
  }

  // 有时区指定，转换到目标时区
  return formatInTargetTimezone(dateObj, type, timezone, locale)
}

/**
 * 本地时间格式化（无时区转换）
 */
function formatLocal(date: Date, type: TimezoneFormatType, locale: any): string {
  try {
    switch (type) {
      case 'full':
        // 完整日期: "2025年10月14日 星期一"
        return format(date, 'yyyy年M月d日 EEEE', { locale })

      case 'date':
        // 仅日期: "2025年10月14日"
        return format(date, 'yyyy年M月d日', { locale })

      case 'time':
        // 仅时间: "14:30:00"
        return format(date, 'HH:mm:ss')

      case 'datetime':
        // 日期时间: "2025年10月14日 14:30:00"
        return format(date, 'yyyy年M月d日 HH:mm:ss', { locale })

      case 'compact':
        // 紧凑格式: "2025/10/14"
        return format(date, 'yyyy/MM/dd')

      case 'relative':
        // 相对时间: "3分钟前"
        return formatDistanceToNow(date, { addSuffix: true, locale })

      default:
        // 默认: ISO 格式
        return format(date, 'yyyy-MM-dd HH:mm:ss')
    }
  } catch (error) {
    console.error('[formatLocal] Format error:', error, { date, type })
    return date.toISOString()
  }
}

/**
 * 目标时区格式化
 */
function formatInTargetTimezone(
  date: Date,
  type: TimezoneFormatType,
  timezone: string,
  locale: any
): string {
  try {
    switch (type) {
      case 'full':
        // 完整日期: "2025年10月14日 星期一"
        return formatInTimeZone(date, timezone, 'yyyy年M月d日 EEEE', { locale })

      case 'date':
        // 仅日期: "2025年10月14日"
        return formatInTimeZone(date, timezone, 'yyyy年M月d日', { locale })

      case 'time':
        // 仅时间: "14:30:00"
        return formatInTimeZone(date, timezone, 'HH:mm:ss', { locale })

      case 'datetime':
        // 日期时间: "2025年10月14日 14:30:00"
        return formatInTimeZone(date, timezone, 'yyyy年M月d日 HH:mm:ss', { locale })

      case 'compact':
        // 紧凑格式: "2025/10/14"
        return formatInTimeZone(date, timezone, 'yyyy/MM/dd', { locale })

      case 'relative':
        // 相对时间: "3分钟前"
        // 需要先转换到目标时区，再计算相对时间
        const zonedDate = toZonedTime(date, timezone)
        return formatDistanceToNow(zonedDate, { addSuffix: true, locale })

      default:
        // 默认: ISO 格式
        return formatInTimeZone(date, timezone, 'yyyy-MM-dd HH:mm:ss', { locale })
    }
  } catch (error) {
    console.error('[formatInTargetTimezone] Format error:', error, {
      date,
      type,
      timezone
    })
    // Fallback 到本地时间
    return formatLocal(date, type, locale)
  }
}

/**
 * 快捷格式化函数
 * 使用默认中文 locale
 */

export const formatFull = (date: string | Date, timezone?: string) =>
  formatWithTimezone(date, 'full', { timezone })

export const formatDate = (date: string | Date, timezone?: string) =>
  formatWithTimezone(date, 'date', { timezone })

export const formatTime = (date: string | Date, timezone?: string) =>
  formatWithTimezone(date, 'time', { timezone })

export const formatDateTime = (date: string | Date, timezone?: string) =>
  formatWithTimezone(date, 'datetime', { timezone })

export const formatCompact = (date: string | Date, timezone?: string) =>
  formatWithTimezone(date, 'compact', { timezone })

export const formatRelative = (date: string | Date, timezone?: string) =>
  formatWithTimezone(date, 'relative', { timezone })
