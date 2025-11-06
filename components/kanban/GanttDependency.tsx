/**
 * 甘特图依赖关系可视化组件
 *
 * 渲染任务之间的依赖箭头
 */

"use client"

import React, { useMemo } from 'react'
import type { GanttTask } from '@/lib/adapters/gantt-adapter'
import { calculateTaskDependencies, getDependencyPaths, type DependencyType } from '@/lib/utils/gantt-dependencies'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'

interface GanttDependencyProps {
  tasks: GanttTask[]
  timeRange: { start: Date; end: Date }
  taskRowHeight: number
  containerWidth: number
  showDependencies?: boolean
}

/**
 * 计算依赖箭头的路径
 */
function calculateArrowPath(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  type: DependencyType
): string {
  const midY = (fromY + toY) / 2
  const curveOffset = 20

  switch (type) {
    case 'finish-to-start':
      // 从前一个任务的右端到后一个任务的左端
      return `M ${fromX} ${fromY} C ${fromX + curveOffset} ${fromY}, ${toX - curveOffset} ${toY}, ${toX} ${toY}`

    case 'start-to-start':
      // 从前一个任务的左端到后一个任务的左端
      return `M ${fromX} ${fromY} C ${fromX} ${fromY + curveOffset}, ${toX} ${toY - curveOffset}, ${toX} ${toY}`

    case 'finish-to-finish':
      // 从前一个任务的右端到后一个任务的右端
      return `M ${fromX} ${fromY} C ${fromX + curveOffset} ${fromY}, ${toX + curveOffset} ${toY}, ${toX} ${toY}`

    case 'start-to-finish':
      // 从前一个任务的左端到后一个任务的右端
      return `M ${fromX} ${fromY} C ${fromX - curveOffset} ${fromY}, ${toX + curveOffset} ${toY}, ${toX} ${toY}`

    default:
      return `M ${fromX} ${fromY} L ${toX} ${toY}`
  }
}

/**
 * 获取箭头标记ID
 */
function getArrowMarkerId(type: DependencyType): string {
  return `arrowhead-${type}`
}

/**
 * 甘特图依赖关系组件
 */
export function GanttDependency({
  tasks,
  timeRange,
  taskRowHeight,
  containerWidth,
  showDependencies = true,
}: GanttDependencyProps) {
  // 计算任务位置
  const taskPositions = useMemo(() => {
    const positions = new Map<string, { x: number; y: number; width: number }>()
    const totalDays = timeRange.end.getTime() - timeRange.start.getTime()
    const pixelsPerDay = containerWidth / totalDays

    tasks.forEach((task, index) => {
      const startOffset = (task.start.getTime() - timeRange.start.getTime()) / (1000 * 60 * 60 * 24)
      const duration = (task.end.getTime() - task.start.getTime()) / (1000 * 60 * 60 * 24) + 1

      const x = startOffset * pixelsPerDay
      const width = duration * pixelsPerDay
      const y = index * taskRowHeight + taskRowHeight / 2

      positions.set(task.id, { x, y, width })
    })

    return positions
  }, [tasks, timeRange, taskRowHeight, containerWidth])

  // 计算依赖关系
  const { taskDependencyInfo, hasCircularDependency } = useMemo(() => {
    if (!showDependencies || tasks.length === 0) {
      return {
        taskDependencyInfo: new Map(),
        hasCircularDependency: false,
      }
    }

    return calculateTaskDependencies(tasks)
  }, [tasks, showDependencies])

  // 获取依赖路径
  const dependencyPaths = useMemo(() => {
    if (!showDependencies || taskDependencyInfo.size === 0) {
      return []
    }

    const paths = getDependencyPaths(tasks, taskDependencyInfo)

    return paths.map((path) => {
      const fromPos = taskPositions.get(path.from.id)
      const toPos = taskPositions.get(path.to.id)

      if (!fromPos || !toPos) {
        return null
      }

      // 根据依赖类型计算起点和终点
      let fromX = fromPos.x
      const fromY = fromPos.y
      let toX = toPos.x
      const toY = toPos.y

      switch (path.type) {
        case 'finish-to-start':
          fromX = fromPos.x + fromPos.width
          toX = toPos.x
          break
        case 'start-to-start':
          fromX = fromPos.x
          toX = toPos.x
          break
        case 'finish-to-finish':
          fromX = fromPos.x + fromPos.width
          toX = toPos.x + toPos.width
          break
        case 'start-to-finish':
          fromX = fromPos.x
          toX = toPos.x + toPos.width
          break
      }

      return {
        ...path,
        from: { ...path.from, x: fromX, y: fromY },
        to: { ...path.to, x: toX, y: toY },
      }
    }).filter((p): p is NonNullable<typeof p> => p !== null)
  }, [tasks, taskDependencyInfo, taskPositions, showDependencies])

  // 如果不显示依赖关系或没有依赖，返回空
  if (!showDependencies || dependencyPaths.length === 0) {
    return null
  }

  return (
    <svg
      className="absolute inset-0 pointer-events-none"
      width={containerWidth}
      height={tasks.length * taskRowHeight}
      style={{ zIndex: 5 }}
    >
      <defs>
        {/* 定义箭头标记 */}
        <marker
          id={getArrowMarkerId('finish-to-start')}
          markerWidth="10"
          markerHeight="10"
          refX="9"
          refY="3"
          orient="auto"
          markerUnits="strokeWidth"
        >
          <path d="M0,0 L0,6 L9,3 z" fill="#64748b" />
        </marker>

        <marker
          id={getArrowMarkerId('start-to-start')}
          markerWidth="10"
          markerHeight="10"
          refX="9"
          refY="3"
          orient="auto"
          markerUnits="strokeWidth"
        >
          <path d="M0,0 L0,6 L9,3 z" fill="#0ea5e9" />
        </marker>

        <marker
          id={getArrowMarkerId('finish-to-finish')}
          markerWidth="10"
          markerHeight="10"
          refX="9"
          refY="3"
          orient="auto"
          markerUnits="strokeWidth"
        >
          <path d="M0,0 L0,6 L9,3 z" fill="#8b5cf6" />
        </marker>

        <marker
          id={getArrowMarkerId('start-to-finish')}
          markerWidth="10"
          markerHeight="10"
          refX="9"
          refY="3"
          orient="auto"
          markerUnits="strokeWidth"
        >
          <path d="M0,0 L0,6 L9,3 z" fill="#f59e0b" />
        </marker>

        {/* 渐变定义（用于高亮关键路径） */}
        <linearGradient id="criticalPathGradient" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#f97316" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#fb923c" stopOpacity="0.8" />
        </linearGradient>
      </defs>

      {/* 渲染依赖箭头 */}
      {dependencyPaths.map((path, index) => {
        const fromTask = tasks.find((t) => t.id === path.from.id)!
        const toTask = tasks.find((t) => t.id === path.to.id)!
        const fromInfo = taskDependencyInfo.get(path.from.id)!
        const toInfo = taskDependencyInfo.get(path.to.id)!

        // 判断依赖状态
        const isBlocked = toTask.status !== 'done' && fromTask.status !== 'done'
        const isReady = fromTask.status === 'done' && toTask.status !== 'done'
        const isOnCriticalPath = fromInfo.isCritical && toInfo.isCritical

        // 颜色编码
        let strokeColor = '#64748b' // 默认灰色
        let strokeWidth = 2
        let opacity = 0.6

        if (isOnCriticalPath) {
          strokeColor = '#f97316' // 橙色（关键路径）
          strokeWidth = 2.5
          opacity = 0.9
        } else if (isBlocked) {
          strokeColor = '#ef4444' // 红色（阻塞）
          strokeWidth = 2
          opacity = 0.8
        } else if (isReady) {
          strokeColor = '#10b981' // 绿色（就绪）
          strokeWidth = 2
          opacity = 0.8
        }

        const pathString = calculateArrowPath(
          path.from.x,
          path.from.y,
          path.to.x,
          path.to.y,
          path.type
        )

        return (
          <TooltipProvider key={`${path.from.id}-${path.to.id}-${index}`}>
            <Tooltip>
              <TooltipTrigger asChild>
                <path
                  d={pathString}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={strokeWidth}
                  opacity={opacity}
                  markerEnd={`url(#${getArrowMarkerId(path.type)})`}
                  style={{
                    filter: isOnCriticalPath ? 'drop-shadow(0 0 2px rgba(249, 115, 22, 0.5))' : 'none',
                  }}
                />
              </TooltipTrigger>
              <TooltipContent>
                <div className="text-sm space-y-1">
                  <div className="font-semibold">依赖关系</div>
                  <div>
                    <span className="text-slate-400">前置:</span> {fromTask.name}
                  </div>
                  <div>
                    <span className="text-slate-400">后续:</span> {toTask.name}
                  </div>
                  <div>
                    <span className="text-slate-400">类型:</span>{' '}
                    {path.type === 'finish-to-start' && '完成→开始'}
                    {path.type === 'start-to-start' && '开始→开始'}
                    {path.type === 'finish-to-finish' && '完成→完成'}
                    {path.type === 'start-to-finish' && '开始→完成'}
                  </div>
                  {path.lag !== undefined && path.lag !== 0 && (
                    <div>
                      <span className="text-slate-400">滞后:</span> {path.lag} 天
                    </div>
                  )}
                  <div>
                    <span className="text-slate-400">状态:</span>{' '}
                    <span
                      className={
                        isBlocked
                          ? 'text-rose-400'
                          : isReady
                          ? 'text-emerald-400'
                          : 'text-slate-400'
                      }
                    >
                      {isBlocked ? '阻塞' : isReady ? '就绪' : '进行中'}
                    </span>
                  </div>
                  {isOnCriticalPath && (
                    <div className="text-orange-400 font-semibold">⚡ 关键路径</div>
                  )}
                </div>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )
      })}

      {/* 环形依赖警告 */}
      {hasCircularDependency && (
        <g>
          <rect
            x={containerWidth / 2 - 150}
            y={10}
            width="300"
            height="40"
            fill="#ef4444"
            opacity="0.9"
            rx="4"
          />
          <text
            x={containerWidth / 2}
            y={35}
            textAnchor="middle"
            fill="white"
            fontSize="14"
            fontWeight="bold"
          >
            ⚠ 检测到环形依赖！
          </text>
        </g>
      )}
    </svg>
  )
}
