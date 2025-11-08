/**
 * 甘特图任务项组件
 *
 * 支持拖拽调整任务时间
 */

"use client"

import React, { useRef, useCallback, useMemo, useEffect } from 'react'
import { differenceInDays } from 'date-fns'
import type { GanttTask } from '@/lib/adapters/gantt-adapter'
import { getTaskDuration } from '@/lib/adapters/gantt-adapter'
import { getZoomConfig, type ZoomLevel } from './ZoomControls'

interface GanttChartTaskProps {
  task: GanttTask
  timeRange: { start: Date; end: Date }
  zoom: ZoomLevel
  isDragging?: boolean
  dragPreview?: {
    taskId: string
    newStart: Date
    newEnd: Date
  } | null
  onDragStart: (task: GanttTask) => void
  onDragMove: (task: GanttTask, deltaDays: number) => void
  onDragEnd: (task: GanttTask) => void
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
  isDragging = false,
  dragPreview = null,
  onDragStart,
  onDragMove,
  onDragEnd,
}: GanttChartTaskProps) {
  const dragRef = useRef<HTMLDivElement>(null)
  const startPageX = useRef<number>(0)
  const lastDeltaDays = useRef<number>(0)

  // 判断是否是预览状态
  const isPreview = dragPreview?.taskId === task.id

  const displayTask = isPreview
    ? { ...task, start: dragPreview.newStart, end: dragPreview.newEnd }
    : task

  // 计算任务条位置 - 所有Hook必须在条件判断之前
  const barStyle = useMemo(
    () => calculateTaskBarStyle(displayTask, timeRange, zoom),
    [displayTask, timeRange, zoom]
  )

  // 拖拽处理函数 - 所有Hook必须在条件判断之前
  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()

      startPageX.current = e.pageX
      lastDeltaDays.current = 0
      onDragStart(task)
    },
    [task, onDragStart]
  )

  // 全局鼠标移动事件
  useEffect(() => {
    if (!isDragging) return

    const handleGlobalMouseMove = (e: MouseEvent) => {
      e.preventDefault()

      const zoomConfig = getZoomConfig(zoom)
      const deltaX = e.pageX - startPageX.current
      const deltaDays = Math.round(deltaX / zoomConfig.pixelsPerDay)

      // 只在变化时触发
      if (deltaDays !== lastDeltaDays.current) {
        const incrementalDelta = deltaDays - lastDeltaDays.current
        onDragMove(task, incrementalDelta)
        lastDeltaDays.current = deltaDays
      }
    }

    const handleGlobalMouseUp = (e: MouseEvent) => {
      e.preventDefault()
      onDragEnd(task)
    }

    // 添加全局监听
    document.addEventListener('mousemove', handleGlobalMouseMove)
    document.addEventListener('mouseup', handleGlobalMouseUp)

    return () => {
      document.removeEventListener('mousemove', handleGlobalMouseMove)
      document.removeEventListener('mouseup', handleGlobalMouseUp)
    }
  }, [isDragging, task, onDragMove, onDragEnd, zoom])


  // 里程碑任务由 GanttMilestone 组件单独处理 - 条件判断在所有Hook之后
  if (task.type === 'milestone') {
    return null
  }

  return (
    <>
      <div
        className={`relative flex items-center gap-3 group ${isDragging ? 'opacity-50' : ''}`}
      >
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
          ref={dragRef}
          className={`
            absolute top-1/2 transform -translate-y-1/2 rounded
            border-2 cursor-grab active:cursor-grabbing
            ${getTaskBarColor(task)}
            ${isDragging ? 'shadow-lg scale-105' : 'hover:shadow-md'}
            transition-all duration-200 ease-in-out
            ${isPreview ? 'ring-2 ring-white/50' : ''}
          `}
          style={{
            ...barStyle,
            opacity: isPreview ? 0.8 : 1,
          }}
          onMouseDown={handleMouseDown}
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
              isDragging={isDragging}
              dragPreview={dragPreview}
              onDragStart={onDragStart}
              onDragMove={onDragMove}
              onDragEnd={onDragEnd}
            />
          ))}
        </div>
      )}
    </>
  )
}
