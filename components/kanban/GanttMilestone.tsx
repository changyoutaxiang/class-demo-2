/**
 * 甘特图里程碑组件
 *
 * 渲染项目里程碑（菱形标记）
 */

"use client"

import React from 'react'
import type { GanttTask } from '@/lib/adapters/gantt-adapter'
import { isTaskOverdue } from '@/lib/adapters/gantt-adapter'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { format, differenceInDays } from 'date-fns'
import { zhCN } from 'date-fns/locale'

interface GanttMilestoneProps {
  task: GanttTask
  timeRange: { start: Date; end: Date }
  totalDays: number
  isCritical?: boolean
  className?: string
}

/**
 * 获取里程碑颜色
 */
function getMilestoneColor(task: GanttTask): {
  fill: string
  stroke: string
  shadow: string
} {
  if (task.status === 'done') {
    return {
      fill: '#10b981', // emerald-500
      stroke: '#34d399',
      shadow: 'drop-shadow(0 0 4px rgba(16, 185, 129, 0.5))',
    }
  }

  if (task.status === 'blocked') {
    return {
      fill: '#ef4444', // red-500
      stroke: '#f87171',
      shadow: 'drop-shadow(0 0 4px rgba(239, 68, 68, 0.5))',
    }
  }

  if (isTaskOverdue(task)) {
    return {
      fill: '#f59e0b', // amber-500
      stroke: '#fbbf24',
      shadow: 'drop-shadow(0 0 4px rgba(245, 158, 11, 0.5))',
    }
  }

  return {
    fill: '#64748b', // slate-500
    stroke: '#94a3b8',
    shadow: 'drop-shadow(0 0 2px rgba(100, 116, 139, 0.3))',
  }
}

/**
 * 计算里程碑在时间轴上的位置
 */
function calculateMilestonePosition(
  task: GanttTask,
  timeRange: { start: Date; end: Date },
  totalDays: number
): { left: string; top: string } {
  const startOffset = differenceInDays(task.start, timeRange.start)
  const leftPercent = (startOffset / totalDays) * 100

  return {
    left: `${Math.max(0, leftPercent)}%`,
    top: '50%',
  }
}

/**
 * 甘特图里程碑组件
 */
export function GanttMilestone({
  task,
  timeRange,
  totalDays,
  isCritical = false,
  className = '',
}: GanttMilestoneProps) {
  const colors = getMilestoneColor(task)
  const position = calculateMilestonePosition(task, timeRange, totalDays)
  const overdue = isTaskOverdue(task) && task.status !== 'done'

  // 里程碑大小（相对于任务条高度）
  const size = 16 // 16x16 像素

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div
            className={`absolute transform -translate-x-1/2 -translate-y-1/2 transition-all duration-200 hover:scale-110 ${className}`}
            style={{ left: position.left, top: position.top }}
          >
            {/* 里程碑菱形 */}
            <div
              className="relative"
              style={{
                width: size,
                height: size,
                transform: 'rotate(45deg)',
                filter: colors.shadow,
              }}
            >
              {/* 主菱形 */}
              <div
                className={`w-full h-full rounded-sm ${isCritical ? 'ring-2 ring-orange-400 shadow-[0_0_6px_rgba(251,146,60,0.6)]' : ''}`}
                style={{
                  backgroundColor: colors.fill,
                  border: `2px solid ${colors.stroke}`,
                }}
              />

              {/* 完成标记 */}
              {task.status === 'done' && (
                <div
                  className="absolute inset-0 flex items-center justify-center"
                  style={{
                    transform: 'rotate(-45deg)',
                  }}
                >
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 12 12"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M2 6L5 9L10 3"
                      stroke="white"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              )}

              {/* 逾期闪烁效果 */}
              {overdue && (
                <div
                  className="absolute inset-0 rounded-sm animate-pulse"
                  style={{
                    backgroundColor: colors.fill,
                    opacity: 0.3,
                  }}
                />
              )}
            </div>

            {/* 里程碑标签 */}
            <div
              className="absolute top-1/2 left-1/2 transform -translate-y-1/2 ml-4 whitespace-nowrap"
              style={{
                transform: 'translate-y(-50%) translateX(8px)',
              }}
            >
              <div className="text-xs text-slate-200 font-medium">{task.name}</div>
              <div className="text-xs text-slate-400">
                {format(task.start, 'yyyy/MM/dd', { locale: zhCN })}
              </div>
            </div>
          </div>
        </TooltipTrigger>
        <TooltipContent>
          <div className="space-y-2">
            <div className="font-semibold flex items-center gap-2">
              🎯 里程碑
              {overdue && <span className="text-rose-400 text-xs">(逾期)</span>}
            </div>
            <div className="text-sm space-y-1">
              <div>
                <span className="text-slate-400">名称:</span> {task.name}
              </div>
              <div>
                <span className="text-slate-400">日期:</span>{' '}
                {format(task.start, 'yyyy年MM月dd日', { locale: zhCN })}
              </div>
              <div>
                <span className="text-slate-400">状态:</span>{' '}
                <span
                  className={
                    task.status === 'done'
                      ? 'text-emerald-400'
                      : overdue
                      ? 'text-rose-400'
                      : 'text-amber-400'
                  }
                >
                  {task.status === 'done'
                    ? '已完成'
                    : overdue
                    ? '逾期'
                    : '未完成'}
                </span>
              </div>
              <div>
                <span className="text-slate-400">优先级:</span> {task.priority}
              </div>
              {isCritical && (
                <div className="text-orange-400 font-semibold">⚡ 关键路径</div>
              )}
              {task.progress > 0 && (
                <div>
                  <span className="text-slate-400">进度:</span> {task.progress}%
                </div>
              )}
            </div>

            {/* 里程碑说明 */}
            <div className="text-xs text-slate-500 mt-2 pt-2 border-t border-slate-700">
              💡 里程碑是项目中的重要节点，标志着关键阶段的完成
            </div>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

/**
 * 里程碑图例组件
 */
export function MilestoneLegend() {
  return (
    <div className="flex items-center gap-4 text-xs text-slate-400">
      <div className="flex items-center gap-2">
        <div
          className="w-3 h-3 rounded-sm"
          style={{
            backgroundColor: '#10b981',
            transform: 'rotate(45deg)',
            border: '1px solid #34d399',
          }}
        />
        <span>已完成</span>
      </div>
      <div className="flex items-center gap-2">
        <div
          className="w-3 h-3 rounded-sm"
          style={{
            backgroundColor: '#f59e0b',
            transform: 'rotate(45deg)',
            border: '1px solid #fbbf24',
          }}
        />
        <span>逾期</span>
      </div>
      <div className="flex items-center gap-2">
        <div
          className="w-3 h-3 rounded-sm"
          style={{
            backgroundColor: '#64748b',
            transform: 'rotate(45deg)',
            border: '1px solid #94a3b8',
          }}
        />
        <span>未完成</span>
      </div>
    </div>
  )
}
