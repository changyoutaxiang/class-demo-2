/**
 * 甘特图基线比较组件
 *
 * 在甘特图上显示基线与当前计划的对比
 */

"use client"

import React from 'react'
import type { GanttTask } from '@/lib/adapters/gantt-adapter'
import type { BaselineData, BaselineComparison } from '@/lib/utils/gantt-baseline'
import { format, differenceInDays } from 'date-fns'
import { zhCN } from 'date-fns/locale'

interface GanttBaselineComparisonProps {
  task: GanttTask
  timeRange: { start: Date; end: Date }
  totalDays: number
  baseline?: BaselineData
  comparison?: BaselineComparison
}

/**
 * 计算任务条在时间轴上的位置
 */
function calculateTaskBarStyle(
  task: GanttTask,
  timeRange: { start: Date; end: Date },
  totalDays: number
): { left: string; width: string } {
  const startOffset = differenceInDays(task.start, timeRange.start)
  const duration = differenceInDays(task.end, task.start) + 1

  const leftPercent = (startOffset / totalDays) * 100
  const widthPercent = (duration / totalDays) * 100

  return {
    left: `${Math.max(0, leftPercent)}%`,
    width: `${Math.max(2, widthPercent)}%`,
  }
}

/**
 * 计算基线位置
 */
function calculateBaselineStyle(
  baselineStart: Date,
  baselineEnd: Date,
  timeRange: { start: Date; end: Date },
  totalDays: number
): { left: string; width: string } {
  const startOffset = differenceInDays(baselineStart, timeRange.start)
  const duration = differenceInDays(baselineEnd, baselineStart) + 1

  const leftPercent = (startOffset / totalDays) * 100
  const widthPercent = (duration / totalDays) * 100

  return {
    left: `${Math.max(0, leftPercent)}%`,
    width: `${Math.max(2, widthPercent)}%`,
  }
}

/**
 * 基线比较样式
 */
function getComparisonStyle(comparison?: BaselineComparison) {
  if (!comparison) {
    return {
      border: '2px dashed rgba(148, 163, 184, 0.5)',
      background: 'rgba(148, 163, 184, 0.1)',
    }
  }

  if (comparison.isBehindSchedule) {
    return {
      border: '2px dashed rgba(239, 68, 68, 0.8)',
      background: 'rgba(239, 68, 68, 0.1)',
    }
  }

  if (comparison.isAheadOfSchedule) {
    return {
      border: '2px dashed rgba(16, 185, 129, 0.8)',
      background: 'rgba(16, 185, 129, 0.1)',
    }
  }

  return {
    border: '2px dashed rgba(59, 130, 246, 0.8)',
    background: 'rgba(59, 130, 246, 0.1)',
  }
}

/**
 * 基线比较组件
 */
export function GanttBaselineComparison({
  task,
  timeRange,
  totalDays,
  baseline,
  comparison,
}: GanttBaselineComparisonProps) {
  if (!baseline) {
    return null
  }

  // 查找当前任务的基线数据
  const baselineTask = baseline.tasks.find((t) => t.taskId === task.id)
  if (!baselineTask) {
    return null
  }

  // 当前任务的基线位置
  const currentBarStyle = calculateTaskBarStyle(task, timeRange, totalDays)
  // 基线的位置
  const baselineBarStyle = calculateBaselineStyle(
    baselineTask.originalStart,
    baselineTask.originalEnd,
    timeRange,
    totalDays
  )

  const comparisonStyle = getComparisonStyle(comparison)

  // 判断是否需要显示（基线与当前计划不重叠）
  const hasVariance =
    task.start.getTime() !== baselineTask.originalStart.getTime() ||
    task.end.getTime() !== baselineTask.originalEnd.getTime()

  if (!hasVariance) {
    return null
  }

  return (
    <>
      {/* 基线（背景层） */}
      <div
        className="absolute top-0 h-full pointer-events-none"
        style={{
          ...baselineBarStyle,
          zIndex: 1,
        }}
      >
        <div
          className="w-full h-full rounded"
          style={{
            border: comparisonStyle.border,
            background: comparisonStyle.background,
          }}
        />
      </div>

      {/* 偏差指示器 */}
      {comparison && comparison.delayDays !== 0 && (
        <div
          className="absolute top-0 h-full flex items-center pointer-events-none"
          style={{
            left: comparison.delayDays > 0 ? currentBarStyle.left : baselineBarStyle.left,
            zIndex: 20,
          }}
        >
          <div
            className={`
              px-2 py-1 rounded text-xs font-medium whitespace-nowrap
              ${comparison.delayDays > 0
                ? 'bg-rose-500/90 text-white'
                : 'bg-emerald-500/90 text-white'
              }
            `}
          >
            {comparison.delayDays > 0 ? '+' : ''}
            {comparison.delayDays}天
          </div>
        </div>
      )}
    </>
  )
}

/**
 * 基线图例组件
 */
export function BaselineLegend() {
  return (
    <div className="flex items-center gap-4 text-xs text-slate-400">
      <div className="flex items-center gap-2">
        <div
          className="w-4 h-4 rounded"
          style={{
            border: '2px dashed rgba(59, 130, 246, 0.8)',
            background: 'rgba(59, 130, 246, 0.1)',
          }}
        />
        <span>基线（按计划）</span>
      </div>
      <div className="flex items-center gap-2">
        <div
          className="w-4 h-4 rounded"
          style={{
            border: '2px dashed rgba(16, 185, 129, 0.8)',
            background: 'rgba(16, 185, 129, 0.1)',
          }}
        />
        <span>提前完成</span>
      </div>
      <div className="flex items-center gap-2">
        <div
          className="w-4 h-4 rounded"
          style={{
            border: '2px dashed rgba(239, 68, 68, 0.8)',
            background: 'rgba(239, 68, 68, 0.1)',
          }}
        />
        <span>延期</span>
      </div>
    </div>
  )
}
