'use client'

import { useEffect, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type {
  UserTimezonePreference,
  TimezonePreferenceInput,
  GetTimezonePreferenceResponse,
  UpdateTimezonePreferenceResponse
} from '@/types/timezone'
import {
  formatWithTimezone,
  formatFull,
  formatDate,
  formatTime,
  formatDateTime,
  formatCompact,
  formatRelative
} from '@/lib/utils/timezone-formatter'

/**
 * 时区管理 Hook
 *
 * 功能：
 * 1. 读取用户时区偏好（数据库 > cookie > 浏览器默认）
 * 2. 提供更新时区偏好的方法
 * 3. 自动检测浏览器时区
 * 4. 计算当前生效的时区
 *
 * @example
 * ```tsx
 * function MyComponent() {
 *   const {
 *     currentTimezone,
 *     detectedTimezone,
 *     preference,
 *     updateTimezone,
 *     isLoading
 *   } = useTimezone()
 *
 *   return (
 *     <div>
 *       <p>当前时区: {currentTimezone}</p>
 *       <p>检测到的时区: {detectedTimezone}</p>
 *       <button onClick={() => updateTimezone({ timezone_mode: 'manual', timezone_value: 'America/New_York' })}>
 *         切换到纽约时间
 *       </button>
 *     </div>
 *   )
 * }
 * ```
 */
export function useTimezone() {
  const queryClient = useQueryClient()
  const [detectedTimezone, setDetectedTimezone] = useState<string>('')

  // 自动检测浏览器时区
  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
      setDetectedTimezone(tz)
    } catch (error) {
      console.error('[useTimezone] Failed to detect timezone:', error)
      setDetectedTimezone('Asia/Shanghai') // fallback
    }
  }, [])

  // 获取用户时区偏好
  const {
    data: response,
    isLoading,
    error
  } = useQuery<GetTimezonePreferenceResponse>({
    queryKey: ['timezone-preference'],
    queryFn: async () => {
      const res = await fetch('/api/settings/timezone')
      if (!res.ok) {
        throw new Error(`Failed to fetch timezone preference: ${res.status}`)
      }
      return res.json()
    },
    staleTime: 5 * 60 * 1000, // 5分钟内不重新请求
    retry: 2
  })

  const preference: UserTimezonePreference | null = response?.data || null

  // 更新时区偏好
  const updateMutation = useMutation<
    UpdateTimezonePreferenceResponse,
    Error,
    TimezonePreferenceInput
  >({
    mutationFn: async (input: TimezonePreferenceInput) => {
      const res = await fetch('/api/settings/timezone', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input)
      })

      if (!res.ok) {
        const errorData = await res.json()
        throw new Error(errorData.error || 'Failed to update timezone preference')
      }

      return res.json()
    },
    onSuccess: (data) => {
      // 更新缓存
      queryClient.setQueryData(['timezone-preference'], data)
      // 可选：显示成功提示
      console.log('[useTimezone] Timezone updated successfully:', data.data)
    },
    onError: (error) => {
      console.error('[useTimezone] Update error:', error)
      // 可选：显示错误提示
    }
  })

  // 计算当前生效的时区
  const currentTimezone =
    preference?.timezone_mode === 'manual'
      ? preference.timezone_value || detectedTimezone
      : detectedTimezone

  return {
    // 状态
    preference,
    isLoading,
    error,
    detectedTimezone,
    currentTimezone,

    // 操作方法
    updateTimezone: updateMutation.mutate,
    updateTimezoneAsync: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    updateError: updateMutation.error,

    // 格式化方法（修复2: 避免Hook循环依赖）
    formatters: {
      formatFull: (date: string | Date) => formatFull(date, currentTimezone),
      formatDate: (date: string | Date) => formatDate(date, currentTimezone),
      formatTime: (date: string | Date) => formatTime(date, currentTimezone),
      formatDateTime: (date: string | Date) => formatDateTime(date, currentTimezone),
      formatCompact: (date: string | Date) => formatCompact(date, currentTimezone),
      formatRelative: (date: string | Date) => formatRelative(date, currentTimezone)
    }
  }
}

/**
 * React Hook 版本的时区格式化器
 * 自动使用用户偏好的时区
 *
 * @deprecated 使用 useTimezone().formatters 代替，避免Hook循环依赖
 *
 * @example
 * ```tsx
 * function MyComponent() {
 *   // 旧方式（已废弃）
 *   // const { formatDate } = useTimezoneFormatter()
 *
 *   // 新方式（推荐）
 *   const { formatters } = useTimezone()
 *   const { formatDate, formatDateTime, formatRelative } = formatters
 *
 *   return (
 *     <div>
 *       <p>创建日期: {formatDate(createdAt)}</p>
 *       <p>更新时间: {formatDateTime(updatedAt)}</p>
 *       <p>最后活动: {formatRelative(lastActiveAt)}</p>
 *     </div>
 *   )
 * }
 * ```
 */
export function useTimezoneFormatter() {
  const { currentTimezone } = useTimezone()

  return {
    formatFull: (date: string | Date) => formatFull(date, currentTimezone),
    formatDate: (date: string | Date) => formatDate(date, currentTimezone),
    formatTime: (date: string | Date) => formatTime(date, currentTimezone),
    formatDateTime: (date: string | Date) => formatDateTime(date, currentTimezone),
    formatCompact: (date: string | Date) => formatCompact(date, currentTimezone),
    formatRelative: (date: string | Date) => formatRelative(date, currentTimezone),
    formatWithTimezone: formatWithTimezone,
    currentTimezone
  }
}
