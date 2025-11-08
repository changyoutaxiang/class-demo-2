/**
 * 甘特图任务项组件
 *
 * 支持拖拽调整任务时间
 */

"use client"

import React, { useRef, useCallback, useMemo, useEffect } from 'react'
import { format, differenceInDays } from 'date-fns'
import { zhCN } from 'date-fns/locale'
import type { GanttTask } from '@/lib/adapters/gantt-adapter'
import { isTaskOverdue, getTaskDuration } from '@/lib/adapters/gantt-adapter'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { formatDateRange } from '@/hooks/kanban/useGanttInteractions'
import { getZoomConfig, type ZoomLevel } from './ZoomControls'
import {
  compareProgress,
  getHealthColorClass,
  getHealthIcon,
  getHealthLabel,
  formatProgressLabel,
} from '@/lib/utils/gantt-progress'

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
 * 获取任务条样式（颜色）
 */
function getTaskBarColor(task: GanttTask): string {
  // 根据状态和优先级设置颜色
  const colors: Record<string, string> = {
    done: 'bg-emerald-500/80 border-emerald-400',
    in_progress: 'bg-sky-500/80 border-sky-400',
    todo: 'bg-slate-500/80 border-slate-400',
    blocked: 'bg-rose-500/80 border-rose-400',
    pending: 'bg-amber-500/80 border-amber-400',
    planning: 'bg-violet-500/80 border-violet-400',
  }

  // 紧急任务使用更高对比度
  if (task.priority === 'urgent' && task.status !== 'done') {
    return 'bg-rose-600/90 border-rose-500'
  }

  return colors[task.status || ''] || colors.todo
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

  // 判断任务是否逾期 - 所有Hook必须在条件判断之前
  const overdue = useMemo(() => isTaskOverdue(displayTask), [displayTask])

  // 计算进度对比
  const progressComparison = useMemo(
    () => compareProgress(displayTask),
    [displayTask]
  )

  // 里程碑任务由 GanttMilestone 组件单独处理 - 条件判断在所有Hook之后
  if (task.type === 'milestone') {
    return null
  }

  return (
    <TooltipProvider>
      <div
        className={`relative flex items-center gap-3 group ${isDragging ? 'opacity-50' : ''}`}
      >
        {/* 任务标签 */}
        <div className="w-1/4 min-w-[200px] flex-shrink-0">
          <div className="flex items-center gap-2">
            {/* 优先级指示器 */}
            {task.priority === 'urgent' && (
              <div className="w-2 h-2 bg-rose-400 rounded-full animate-pulse" />
            )}
            <div className="text-sm text-slate-200 truncate" title={task.name}>
              {task.name}
            </div>
          </div>
          <div className="text-xs text-slate-400 mt-1">
            {format(displayTask.start, 'MM/dd', { locale: zhCN })} -{' '}
            {format(displayTask.end, 'MM/dd', { locale: zhCN })}
          </div>
        </div>

        {/* 时间线 */}
        <div className="flex-1 relative h-10 bg-slate-900/50 rounded">
          {/* 任务条 */}
          <Tooltip>
            <TooltipTrigger asChild>
              <div
                ref={dragRef}
                className={`
                  absolute top-1/2 transform -translate-y-1/2 rounded
                  border-2 cursor-grab active:cursor-grabbing
                  ${getTaskBarColor(task)}
                  ${isDragging ? 'shadow-lg scale-105' : 'hover:shadow-md'}
                  transition-all duration-200 ease-in-out
                  flex items-center justify-between px-2
                  ${overdue && task.status !== 'done' ? 'ring-2 ring-rose-400/50' : ''}
                  ${isPreview ? 'ring-2 ring-sky-400/70 shadow-sky-400/50' : ''}
                  ${task.status !== 'done' ? getHealthColorClass(progressComparison.health) : ''}
                `}
                style={{
                  ...barStyle,
                  opacity: isPreview ? 0.8 : 1,
                }}
                onMouseDown={handleMouseDown}
              >
                {/* 双色进度条：计划进度（浅色）+ 实际进度（深色） */}
                {task.status !== 'done' && progressComparison.plannedProgress > 0 && (
                  <>
                    {/* 计划进度（背景层） */}
                    <div
                      className="absolute left-0 top-0 bottom-0 bg-white/15 rounded-l border-r border-white/30"
                      style={{ width: `${progressComparison.plannedProgress}%` }}
                      title={`计划进度: ${progressComparison.plannedProgress}%`}
                    />
                    {/* 实际进度（前景层） */}
                    <div
                      className="absolute left-0 top-0 bottom-0 bg-white/40 rounded-l"
                      style={{ width: `${progressComparison.actualProgress}%` }}
                      title={`实际进度: ${progressComparison.actualProgress}%`}
                    />
                  </>
                )}
                {/* 已完成任务显示完整进度 */}
                {task.status === 'done' && (
                  <div className="absolute left-0 top-0 bottom-0 bg-white/30 rounded-l w-full" />
                )}

                {/* 任务标签 */}
                <span className="text-xs text-white font-medium truncate flex items-center gap-1">
                  <span>{formatDateRange(displayTask.start, displayTask.end)}</span>
                </span>
              </div>
            </TooltipTrigger>
            <TooltipContent className="max-w-sm">
              <div className="space-y-2">
                <div className="font-semibold">{task.name}</div>
                <div className="text-sm space-y-1">
                  <div>
                    <span className="text-slate-400">时间:</span>{' '}
                    {formatDateRange(displayTask.start, displayTask.end)}
                  </div>
                  <div>
                    <span className="text-slate-400">实际进度:</span> {progressComparison.actualProgress}%
                  </div>
                  {task.status !== 'done' && (
                    <>
                      <div>
                        <span className="text-slate-400">计划进度:</span> {progressComparison.plannedProgress}%
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-slate-400">健康度:</span>
                        <span className={`font-semibold ${
                          progressComparison.health === 'healthy' ? 'text-emerald-400' :
                          progressComparison.health === 'warning' ? 'text-amber-400' :
                          'text-rose-400'
                        }`}>
                          {getHealthIcon(progressComparison.health)} {getHealthLabel(progressComparison.health)}
                        </span>
                      </div>
                      {progressComparison.deviation !== 0 && (
                        <div className="text-xs text-slate-500">
                          {progressComparison.deviation > 0
                            ? `提前 ${progressComparison.deviation}%`
                            : `落后 ${Math.abs(progressComparison.deviation)}%`
                          }
                        </div>
                      )}
                    </>
                  )}
                  <div>
                    <span className="text-slate-400">状态:</span>{' '}
                    <span
                      className={`
                        ${task.status === 'done' ? 'text-emerald-400' : ''}
                        ${task.status === 'in_progress' ? 'text-sky-400' : ''}
                        ${task.status === 'blocked' ? 'text-rose-400' : ''}
                      `}
                    >
                      {task.status}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400">优先级:</span> {task.priority}
                  </div>
                  {overdue && task.status !== 'done' && (
                    <div className="text-rose-400 font-semibold">⚠ 任务逾期</div>
                  )}
                  {isPreview && (
                    <div className="text-sky-400 font-semibold">
                      📅 预览: 拖拽调整中
                    </div>
                  )}
                </div>
              </div>
            </TooltipContent>
          </Tooltip>

          {/* 逾期标记 */}
          {overdue && task.status !== 'done' && (
            <div className="absolute right-2 top-1/2 transform -translate-y-1/2 text-xs text-rose-400">
              逾期
            </div>
          )}

          {/* 依赖箭头将在这里渲染（Phase 2） */}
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
    </TooltipProvider>
  )
}
