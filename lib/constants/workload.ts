// 工作负载相关常量配置

// 工作负载阈值配置
export const WORKLOAD_THRESHOLDS = {
  // 过载阈值（工作负载百分比）
  OVERLOADED: 100,
  // 忙碌阈值（工作负载百分比）
  BUSY: 80,
  // 可用阈值（工作负载百分比）
  AVAILABLE: 0,
} as const

// 工作时长限制
export const WORK_HOURS_LIMITS = {
  // 每周最大工作小时数
  MAX_WEEKLY_HOURS: 168, // 7天 * 24小时
  // 默认每周工作小时数
  DEFAULT_WEEKLY_HOURS: 40,
  // 每天标准工作小时数
  STANDARD_DAILY_HOURS: 8,
  // 每天最大工作小时数
  MAX_DAILY_HOURS: 24,
} as const

// 工作负载可用性状态
export type WorkloadAvailability = 'available' | 'busy' | 'overloaded'

// 根据工作负载百分比计算可用性状态
export function calculateAvailability(workloadPercentage: number): WorkloadAvailability {
  if (workloadPercentage >= WORKLOAD_THRESHOLDS.OVERLOADED) {
    return 'overloaded'
  } else if (workloadPercentage >= WORKLOAD_THRESHOLDS.BUSY) {
    return 'busy'
  }
  return 'available'
}

// 验证工作时长的合理性
export function validateWorkHours(hours: number, type: 'weekly' | 'daily' = 'weekly'): void {
  if (hours < 0) {
    throw new Error('Work hours cannot be negative')
  }

  const maxHours = type === 'weekly'
    ? WORK_HOURS_LIMITS.MAX_WEEKLY_HOURS
    : WORK_HOURS_LIMITS.MAX_DAILY_HOURS

  if (hours > maxHours) {
    throw new Error(`Work hours cannot exceed ${maxHours} hours per ${type === 'weekly' ? 'week' : 'day'}`)
  }
}
