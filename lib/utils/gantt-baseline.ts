/**
 * 甘特图基线比较工具
 *
 * 处理项目基线数据，计算计划vs实际的差异
 */

import { parseISO, isValid } from 'date-fns'
import type { GanttTask } from '@/lib/adapters/gantt-adapter'

// 基线数据类型
export interface BaselineData {
  projectId: string
  name: string
  createdAt: string // ISO 字符串
  tasks: BaselineTask[]
}

// 基线任务数据
export interface BaselineTask {
  taskId: string
  originalStart: Date
  originalEnd: Date
  originalProgress: number
}

// 基线比较结果
export interface BaselineComparison {
  taskId: string
  isDelayed: boolean // 是否延期
  delayDays: number // 延期天数（负数表示提前）
  scheduleVariance: number // 进度偏差（实际进度 - 计划进度）
  isAheadOfSchedule: boolean // 是否超前
  isBehindSchedule: boolean // 是否落后
}

// 基线比较结果汇总
export interface BaselineSummary {
  totalTasks: number
  delayedTasks: number
  onTimeTasks: number
  aheadOfScheduleTasks: number
  averageDelayDays: number
  schedulePerformanceIndex: number // 进度绩效指数 (SPI)
}

/**
 * 创建基线数据
 */
export function createBaseline(
  projectId: string,
  name: string,
  tasks: GanttTask[]
): BaselineData {
  return {
    projectId,
    name,
    createdAt: new Date().toISOString(),
    tasks: tasks.map((task) => ({
      taskId: task.id,
      originalStart: task.start,
      originalEnd: task.end,
      originalProgress: task.progress,
    })),
  }
}

/**
 * 计算任务基线比较
 */
export function compareTaskWithBaseline(
  currentTask: GanttTask,
  baselineTask?: BaselineTask
): BaselineComparison | null {
  if (!baselineTask) {
    return null
  }

  const scheduleVariance = currentTask.progress - baselineTask.originalProgress
  const delayDays = Math.floor(
    (currentTask.start.getTime() - baselineTask.originalStart.getTime()) / (1000 * 60 * 60 * 24)
  )

  return {
    taskId: currentTask.id,
    isDelayed: delayDays > 0,
    delayDays,
    scheduleVariance,
    isAheadOfSchedule: delayDays < 0 && scheduleVariance >= 0,
    isBehindSchedule: delayDays > 0 || scheduleVariance < 0,
  }
}

/**
 * 计算所有任务的基线比较
 */
export function compareBaseline(
  tasks: GanttTask[],
  baseline?: BaselineData
): Map<string, BaselineComparison> {
  const comparisonMap = new Map<string, BaselineComparison>()

  if (!baseline) {
    return comparisonMap
  }

  const baselineTaskMap = new Map<string, BaselineTask>()
  baseline.tasks.forEach((task) => {
    baselineTaskMap.set(task.taskId, task)
  })

  tasks.forEach((task) => {
    const baselineTask = baselineTaskMap.get(task.id)
    const comparison = compareTaskWithBaseline(task, baselineTask)
    if (comparison) {
      comparisonMap.set(task.id, comparison)
    }
  })

  return comparisonMap
}

/**
 * 生成基线比较汇总
 */
export function generateBaselineSummary(
  comparisons: Map<string, BaselineComparison>
): BaselineSummary {
  const comparisonsArray = Array.from(comparisons.values())

  if (comparisonsArray.length === 0) {
    return {
      totalTasks: 0,
      delayedTasks: 0,
      onTimeTasks: 0,
      aheadOfScheduleTasks: 0,
      averageDelayDays: 0,
      schedulePerformanceIndex: 1,
    }
  }

  const totalTasks = comparisonsArray.length
  const delayedTasks = comparisonsArray.filter((c) => c.isDelayed).length
  const onTimeTasks = comparisonsArray.filter(
    (c) => !c.isDelayed && !c.isAheadOfSchedule
  ).length
  const aheadOfScheduleTasks = comparisonsArray.filter((c) => c.isAheadOfSchedule).length

  const totalDelayDays = comparisonsArray.reduce((sum, c) => sum + c.delayDays, 0)
  const averageDelayDays = Math.round(totalDelayDays / totalTasks)

  // 简化的进度绩效指数 (SPI)
  // SPI = 实际完成工作量 / 计划完成工作量
  const completedTasks = comparisonsArray.filter((c) => c.scheduleVariance >= 0).length
  const schedulePerformanceIndex = completedTasks / totalTasks

  return {
    totalTasks,
    delayedTasks,
    onTimeTasks,
    aheadOfScheduleTasks,
    averageDelayDays,
    schedulePerformanceIndex: Number(schedulePerformanceIndex.toFixed(2)),
  }
}

/**
 * 获取基线状态颜色
 */
export function getBaselineStatusColor(comparison?: BaselineComparison): {
  border: string
  background: string
  shadow: string
} {
  if (!comparison) {
    return {
      border: 'rgba(148, 163, 184, 0.5)',
      background: 'rgba(148, 163, 184, 0.2)',
      shadow: '0 0 0 rgba(0, 0, 0, 0)',
    }
  }

  if (comparison.isBehindSchedule) {
    return {
      border: 'rgba(239, 68, 68, 0.8)',
      background: 'rgba(239, 68, 68, 0.1)',
      shadow: '0 0 4px rgba(239, 68, 68, 0.3)',
    }
  }

  if (comparison.isAheadOfSchedule) {
    return {
      border: 'rgba(16, 185, 129, 0.8)',
      background: 'rgba(16, 185, 129, 0.1)',
      shadow: '0 0 4px rgba(16, 185, 129, 0.3)',
    }
  }

  return {
    border: 'rgba(59, 130, 246, 0.8)',
    background: 'rgba(59, 130, 246, 0.1)',
    shadow: '0 0 4px rgba(59, 130, 246, 0.3)',
  }
}

/**
 * 检查任务是否有基线数据
 */
export function hasBaselineData(task: GanttTask, baseline?: BaselineData): boolean {
  if (!baseline) return false
  return baseline.tasks.some((t) => t.taskId === task.id)
}

/**
 * 获取任务的基线数据
 */
export function getBaselineTask(taskId: string, baseline?: BaselineData): BaselineTask | undefined {
  if (!baseline) return undefined
  return baseline.tasks.find((t) => t.taskId === taskId)
}

/**
 * 计算基线偏差
 */
export function calculateBaselineVariance(
  currentStart: Date,
  currentEnd: Date,
  baselineTask?: BaselineTask
): {
  startVariance: number // 天数
  endVariance: number // 天数
  durationVariance: number // 天数
} {
  if (!baselineTask) {
    return {
      startVariance: 0,
      endVariance: 0,
      durationVariance: 0,
    }
  }

  const startVariance = Math.floor(
    (currentStart.getTime() - baselineTask.originalStart.getTime()) / (1000 * 60 * 60 * 24)
  )

  const endVariance = Math.floor(
    (currentEnd.getTime() - baselineTask.originalEnd.getTime()) / (1000 * 60 * 60 * 24)
  )

  const durationVariance = endVariance - startVariance

  return {
    startVariance,
    endVariance,
    durationVariance,
  }
}
