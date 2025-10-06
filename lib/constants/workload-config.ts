/**
 * 工作负载状态配置常量
 * 用于统一管理工作负载相关的显示配置
 */

import { MemberWorkload } from '@/types/user'

export const WORKLOAD_STATUS_CONFIG = {
  available: {
    label: '空闲',
    color: 'text-green-600 dark:text-green-400',
    bgColor: 'bg-green-500',
    badgeVariant: 'secondary' as const,
    badgeClassName: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  },
  busy: {
    label: '繁忙',
    color: 'text-yellow-600 dark:text-yellow-400',
    bgColor: 'bg-yellow-500',
    badgeVariant: 'secondary' as const,
    badgeClassName: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
  },
  overloaded: {
    label: '超负荷',
    color: 'text-red-600 dark:text-red-400',
    bgColor: 'bg-red-500',
    badgeVariant: 'destructive' as const,
    badgeClassName: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  },
} as const

export type WorkloadAvailability = keyof typeof WORKLOAD_STATUS_CONFIG

/**
 * 获取工作负载状态配置
 */
export function getWorkloadConfig(availability: MemberWorkload['availability']) {
  return WORKLOAD_STATUS_CONFIG[availability]
}
