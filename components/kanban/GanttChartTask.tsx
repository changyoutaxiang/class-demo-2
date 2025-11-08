/**
 * 甘特图任务项组件
 *
 * 支持拖拽调整任务时间
 */

"use client"

import React, { useMemo } from 'react'
import { differenceInDays } from 'date-fns'
import type { GanttTask } from '@/lib/adapters/gantt-adapter'
import { getTaskDuration } from '@/lib/adapters/gantt-adapter'
import { getZoomConfig, type ZoomLevel } from './ZoomControls'

interface GanttChartTaskProps {
  task: GanttTask
  timeRange: { start: Date; end: Date }
  zoom: ZoomLevel
}

/**
 * 获取任务条样式（颜色） - 简化版：只根据状态
 */
function getTaskBarColor(task: GanttTask): string {
  // 只区分两种状态：已完成 vs 进行中
  if (task.status === 'done') {
    return 'bg-emerald-500/90 border-emerald-400'
  }
  
  // 所有其他状态统一使用蓝色（进行中）
  return 'bg-sky-500/90 border-sky-400'
}

/**
 * 计算任务条的位置和宽度
 */
function calculateTaskBarStyle(
  task: GanttTask,
  timeRange: { start: Date; end: Date },
  zoom: ZoomLevel
): { left: string; width: string; height: string } {
  const zoomConfig = getZoomConfig(zoom)
  const totalDays = differenceInDays(timeRange.end, timeRange.start)

  const startOffset = differenceInDays(task.start, timeRange.start)
  const duration = getTaskDuration(task)

  const leftPercent = (startOffset / totalDays) * 100
  const widthPercent = (duration / totalDays) * 100

  return {
    left: `${Math.max(0, leftPercent)}%`,
    width: `${Math.max(2, widthPercent)}%`,
    height: `${zoomConfig.taskBarHeight}px`,
  }
}

/**
 * 甘特图任务项组件
 */
export function GanttChartTask({
  task,
  timeRange,
  zoom,
}: GanttChartTaskProps) {

  // 计算任务条位置
  const barStyle = useMemo(
    () => calculateTaskBarStyle(task, timeRange, zoom),
    [task, timeRange, zoom]
  )



  // 里程碑任务由 GanttMilestone 组件单独处理 - 条件判断在所有Hook之后
  if (task.type === 'milestone') {
    return null
  }

  return (
    <>
      <div className="relative flex items-center gap-3">
        {/* 任务标签 */}
        <div className="w-1/4 min-w-[200px] flex-shrink-0">
          <div className="text-sm text-slate-200 truncate" title={task.name}>
            {task.name}
          </div>
        </div>

        {/* 时间线 */}
        <div className="flex-1 relative h-10 bg-slate-900/50 rounded">
          {/* 任务条 */}
          <div
            className={`
              absolute top-1/2 transform -translate-y-1/2 rounded
              border-2
              ${getTaskBarColor(task)}
            `}
            style={barStyle}
          />
        </div>
      </div>

      {/* 子任务将在这里渲染（Phase 3） */}
      {task.subtasks && task.subtasks.length > 0 && (
        <div className="ml-4 border-l border-slate-700 pl-4 space-y-2">
          {task.subtasks.map((subtask) => (
            <GanttChartTask
              key={subtask.id}
              task={subtask}
              timeRange={timeRange}
              zoom={zoom}
            />
          ))}
        </div>
      )}
    </>
  )
}
