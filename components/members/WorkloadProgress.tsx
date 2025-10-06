'use client'

import * as React from 'react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { MemberWorkload } from '@/types/user'
import { WORKLOAD_STATUS_CONFIG } from '@/lib/constants/workload-config'

interface WorkloadProgressProps {
  workload: MemberWorkload
  variant?: 'default' | 'compact' | 'detailed'
  showBadge?: boolean
  className?: string
}

/**
 * WorkloadProgress 组件 - 工作负载进度显示
 *
 * 功能：
 * - 显示工作负载百分比
 * - 颜色编码的进度条
 * - 多种显示变体（默认/紧凑/详细）
 * - 工作负载状态徽章
 */
export const WorkloadProgress = React.memo(function WorkloadProgress({
  workload,
  variant = 'default',
  showBadge = true,
  className,
}: WorkloadProgressProps) {
  const config = WORKLOAD_STATUS_CONFIG[workload.availability]

  if (variant === 'compact') {
    return (
      <div className={cn('space-y-1', className)}>
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">工作负载</span>
          <span className={cn('font-medium', config.color)}>
            {workload.workload_percentage}%
          </span>
        </div>
        <div className="h-1.5 w-full bg-secondary rounded-full overflow-hidden">
          <div
            className={cn('h-full transition-all', config.bgColor)}
            style={{ width: `${Math.min(workload.workload_percentage, 100)}%` }}
          />
        </div>
      </div>
    )
  }

  if (variant === 'detailed') {
    return (
      <div className={cn('space-y-2', className)}>
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">工作负载</span>
          {showBadge && (
            <Badge variant="secondary" className={cn('text-xs', config.badgeClassName)}>
              {config.label}
            </Badge>
          )}
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">负载率</span>
            <span className={cn('font-semibold', config.color)}>
              {workload.workload_percentage}%
            </span>
          </div>
          <div className="h-2 w-full bg-secondary rounded-full overflow-hidden">
            <div
              className={cn('h-full transition-all', config.bgColor)}
              style={{ width: `${Math.min(workload.workload_percentage, 100)}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="space-y-1">
            <p className="text-muted-foreground">已分配工时</p>
            <p className="font-medium">{workload.total_allocated_hours}h</p>
          </div>
          <div className="space-y-1">
            <p className="text-muted-foreground">实际工时</p>
            <p className="font-medium">{workload.total_actual_hours}h</p>
          </div>
          <div className="space-y-1">
            <p className="text-muted-foreground">任务数量</p>
            <p className="font-medium">{workload.task_count} 个</p>
          </div>
          <div className="space-y-1">
            <p className="text-muted-foreground">本周工时</p>
            <p className="font-medium">{workload.weekly_hours}h</p>
          </div>
        </div>
      </div>
    )
  }

  // 默认变体
  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">工作负载</span>
        <div className="flex items-center gap-2">
          <span className={cn('text-sm font-medium', config.color)}>
            {workload.workload_percentage}%
          </span>
          {showBadge && (
            <Badge variant="secondary" className={cn('text-xs', config.badgeClassName)}>
              {config.label}
            </Badge>
          )}
        </div>
      </div>
      <div className="h-2 w-full bg-secondary rounded-full overflow-hidden">
        <div
          className={cn('h-full transition-all', config.bgColor)}
          style={{ width: `${Math.min(workload.workload_percentage, 100)}%` }}
        />
      </div>
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{workload.total_allocated_hours}h 已分配</span>
        <span>{workload.task_count} 个任务</span>
      </div>
    </div>
  )
})

/**
 * WorkloadBadge 组件 - 简单的工作负载状态徽章
 */
interface WorkloadBadgeProps {
  availability: MemberWorkload['availability']
  percentage?: number
  className?: string
}

export const WorkloadBadge = React.memo(function WorkloadBadge({
  availability,
  percentage,
  className,
}: WorkloadBadgeProps) {
  const config = WORKLOAD_STATUS_CONFIG[availability]

  return (
    <Badge variant="secondary" className={cn('text-xs', config.badgeClassName, className)}>
      {config.label}
      {percentage !== undefined && ` ${percentage}%`}
    </Badge>
  )
})

/**
 * WorkloadRing 组件 - 环形工作负载显示（用于仪表板等场景）
 */
interface WorkloadRingProps {
  workload: MemberWorkload
  size?: number
  strokeWidth?: number
  className?: string
}

export const WorkloadRing = React.memo(function WorkloadRing({
  workload,
  size = 60,
  strokeWidth = 4,
  className,
}: WorkloadRingProps) {
  const config = WORKLOAD_STATUS_CONFIG[workload.availability]
  const radius = (size - strokeWidth) / 2
  const circumference = radius * 2 * Math.PI
  const percentage = Math.min(workload.workload_percentage, 100)
  const strokeDashoffset = circumference - (percentage / 100) * circumference

  return (
    <div
      className={cn('relative inline-flex items-center justify-center', className)}
      role="progressbar"
      aria-valuenow={percentage}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`工作负载 ${percentage}% - ${config.label}`}
    >
      <svg
        width={size}
        height={size}
        className="transform -rotate-90"
        aria-hidden="true"
      >
        {/* 背景圆环 */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-secondary"
        />
        {/* 进度圆环 */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          className={cn('transition-all duration-300', config.color)}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
        <span className={cn('text-xs font-semibold', config.color)}>
          {percentage}%
        </span>
      </div>
    </div>
  )
})
