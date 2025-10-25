/**
 * 时区类型定义
 * 对应数据库表: user_preferences (时区相关字段)
 */

import type { Locale } from 'date-fns'

/**
 * 时区模式
 */
export type TimezoneMode = 'auto' | 'manual'

/**
 * 用户时区偏好 (数据库表字段)
 */
export interface UserTimezonePreference {
  user_id: string
  timezone_mode: TimezoneMode
  timezone_value: string | null
  timezone_updated_at: string
}

/**
 * 用户时区偏好 (创建/更新)
 */
export interface TimezonePreferenceInput {
  timezone_mode: TimezoneMode
  timezone_value?: string | null
}

/**
 * 常用时区定义
 */
export interface TimezoneOption {
  value: string // IANA 时区标识符
  label: string // 显示名称
  offset: string // UTC 偏移量
}

/**
 * 时区格式化类型
 * @example
 * formatTimezone(date, 'full') // "2025年10月14日 星期一"
 * formatTimezone(date, 'relative') // "3分钟前"
 */
export type TimezoneFormatType =
  | 'full'      // 完整日期: 2025年10月14日 星期一
  | 'date'      // 仅日期: 2025年10月14日
  | 'time'      // 仅时间: 14:30:00
  | 'datetime'  // 日期时间: 2025年10月14日 14:30:00
  | 'compact'   // 紧凑格式: 2025/10/14
  | 'relative'  // 相对时间: 3分钟前

/**
 * 时区格式化选项
 */
export interface TimezoneFormatOptions {
  timezone?: string // IANA 时区标识符
  locale?: Locale   // date-fns locale 对象
}

// ============================================
// API 响应类型
// ============================================

/**
 * API 响应: 获取用户时区偏好
 */
export interface GetTimezonePreferenceResponse {
  data: UserTimezonePreference | null
  error?: string
}

/**
 * API 响应: 更新用户时区偏好
 */
export interface UpdateTimezonePreferenceResponse {
  data: UserTimezonePreference | null
  error?: string
}

// ============================================
// 类型守卫和验证函数
// ============================================

/**
 * 验证是否为有效的 IANA 时区标识符
 * 使用浏览器原生 Intl API 进行验证，100% 准确且支持所有 IANA 时区
 *
 * @param value - 待验证的时区字符串
 * @returns 是否为有效时区
 *
 * @example
 * isValidTimezone('Asia/Shanghai') // true
 * isValidTimezone('America/New_York') // true
 * isValidTimezone('America/Argentina/Buenos_Aires') // true (三级时区)
 * isValidTimezone('America/Indiana/Knox') // true (三级时区)
 * isValidTimezone('UTC') // true
 * isValidTimezone('GMT') // true
 * isValidTimezone('Invalid/Timezone') // false
 * isValidTimezone('Beijing') // false (不是 IANA 格式)
 * isValidTimezone('') // false (空字符串)
 */
export function isValidTimezone(value: string): boolean {
  // 1. 基本格式检查
  if (typeof value !== 'string' || value.trim() === '') {
    return false
  }

  // 2. 特殊值快速检查（避免不必要的 API 调用）
  const specialValues = ['UTC', 'GMT']
  if (specialValues.includes(value)) {
    return true
  }

  // 3. 使用 Intl API 验证（100% 准确，支持所有 IANA 时区）
  try {
    // 如果时区有效，这不会抛出错误
    // 注意：传入 undefined 作为 locale 以使用默认 locale
    Intl.DateTimeFormat(undefined, { timeZone: value })
    return true
  } catch (_error) {
    // 时区无效会抛出 RangeError
    return false
  }
}

/**
 * 类型守卫: 检查是否为有效的 TimezoneMode
 * @param value - 待检查的值
 * @returns 是否为 TimezoneMode 类型
 */
export function isTimezoneMode(value: unknown): value is TimezoneMode {
  return value === 'auto' || value === 'manual'
}

// ============================================
// 常量定义
// ============================================

/**
 * 默认时区配置
 */
export const DEFAULT_TIMEZONE_PREFERENCE: TimezonePreferenceInput = {
  timezone_mode: 'auto',
  timezone_value: null
}

/**
 * 常用时区列表 (按地区分组)
 */
export const COMMON_TIMEZONES: Record<string, TimezoneOption[]> = {
  china: [
    { value: 'Asia/Shanghai', label: '中国标准时间 (北京)', offset: 'UTC+8' },
    { value: 'Asia/Hong_Kong', label: '香港', offset: 'UTC+8' },
    { value: 'Asia/Taipei', label: '台北', offset: 'UTC+8' }
  ],
  asia: [
    { value: 'Asia/Tokyo', label: '东京', offset: 'UTC+9' },
    { value: 'Asia/Seoul', label: '首尔', offset: 'UTC+9' },
    { value: 'Asia/Singapore', label: '新加坡', offset: 'UTC+8' },
    { value: 'Asia/Dubai', label: '迪拜', offset: 'UTC+4' },
    { value: 'Asia/Kolkata', label: '印度 (新德里)', offset: 'UTC+5:30' }
  ],
  americas: [
    { value: 'America/New_York', label: '纽约', offset: 'UTC-5/-4' },
    { value: 'America/Los_Angeles', label: '洛杉矶', offset: 'UTC-8/-7' },
    { value: 'America/Chicago', label: '芝加哥', offset: 'UTC-6/-5' },
    { value: 'America/Toronto', label: '多伦多', offset: 'UTC-5/-4' }
  ],
  europe: [
    { value: 'Europe/London', label: '伦敦', offset: 'UTC+0/+1' },
    { value: 'Europe/Paris', label: '巴黎', offset: 'UTC+1/+2' },
    { value: 'Europe/Berlin', label: '柏林', offset: 'UTC+1/+2' },
    { value: 'Europe/Moscow', label: '莫斯科', offset: 'UTC+3' }
  ],
  oceania: [
    { value: 'Australia/Sydney', label: '悉尼', offset: 'UTC+10/+11' },
    { value: 'Pacific/Auckland', label: '奥克兰', offset: 'UTC+12/+13' }
  ],
  others: [
    { value: 'UTC', label: '协调世界时 (UTC)', offset: 'UTC+0' },
    { value: 'GMT', label: '格林威治标准时间 (GMT)', offset: 'UTC+0' }
  ]
}

/**
 * 所有常用时区的扁平化列表
 */
export const ALL_TIMEZONES: TimezoneOption[] = Object.values(COMMON_TIMEZONES).flat()
