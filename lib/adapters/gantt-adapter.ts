/**
 * 甘特图数据适配器
 *
 * 将数据库任务数据转换为甘特图组件所需的格式
 */

import type { Task } from '@/types'
import { parseISO, isValid, differenceInDays } from 'date-fns'

// 甘特图任务类型
export interface GanttTask {
  id: string
  name: string
  start: Date
  end: Date
  progress: number // 0-100
  status: Task['status']
  priority: Task['priority']
  dependencies?: string[] // 依赖的任务ID列表
  subtasks?: GanttTask[] // 子任务
  type?: 'task' | 'milestone'
  color?: string
  assignee?: string
}

// 甘特图依赖关系
export interface GanttDependency {
  from: string // 源任务ID
  to: string // 目标任务ID
  type: 'finish-to-start' | 'start-to-start' | 'finish-to-finish' | 'start-to-finish'
  lag?: number // 滞后时间（天）
}

// 任务颜色映射
const STATUS_COLORS = {
  planning: '#8b5cf6', // violet-500
  todo: '#64748b', // slate-500
  in_progress: '#0ea5e9', // sky-500
  done: '#10b981', // emerald-500
  blocked: '#f43f5e', // rose-500
  pending: '#f59e0b', // amber-500
} as const

const PRIORITY_COLORS = {
  low: '#94a3b8', // slate-400
  medium: '#0ea5e9', // sky-500
  high: '#f59e0b', // amber-500
  urgent: '#ef4444', // red-500
} as const

/**
 * 计算任务进度
 */
function calculateProgress(task: Task): number {
  // 如果有子任务，计算子任务的平均进度
  if ((task as any).subtasks && (task as any).subtasks.length > 0) {
    const subtaskProgress = (task as any).subtasks.reduce(
      (sum: number, subtask: any) => sum + calculateProgress(subtask),
      0
    )
    return Math.round(subtaskProgress / (task as any).subtasks.length)
  }

  // 否则根据状态估算进度
  switch (task.status) {
    case 'done':
      return 100
    case 'in_progress':
      return 50
    case 'blocked':
      return 25
    case 'planning':
      return 10
    case 'pending':
      return 0
    case 'todo':
    default:
      return 0
  }
}

/**
 * 获取任务颜色
 */
function getTaskColor(task: Task): string {
  // 如果任务已完成，优先使用状态颜色
  if (task.status === 'done') {
    return STATUS_COLORS.done
  }

  // 否则根据优先级着色（紧急任务除外）
  if (task.priority === 'urgent') {
    return PRIORITY_COLORS.urgent
  }

  const priority = task.priority || 'medium'
  return (PRIORITY_COLORS as any)[priority] || STATUS_COLORS.todo
}

/**
 * 转换单个任务为甘特图格式
 */
function taskToGanttTask(task: Task): GanttTask {
  // 解析日期
  const startDate = task.start_date ? parseISO(task.start_date) : null
  const endDate = task.due_date ? parseISO(task.due_date) : null

  // 如果没有开始日期，使用创建日期
  const effectiveStartDate =
    startDate && isValid(startDate)
      ? startDate
      : task.created_at
      ? parseISO(task.created_at)
      : new Date()

  // 如果没有结束日期，开始日期 + 1天
  const effectiveEndDate =
    endDate && isValid(endDate)
      ? endDate
      : new Date(effectiveStartDate.getTime() + 24 * 60 * 60 * 1000)

  // 确保结束日期不早于开始日期
  if (effectiveEndDate < effectiveStartDate) {
    effectiveEndDate.setTime(effectiveStartDate.getTime() + 24 * 60 * 60 * 1000)
  }

  return {
    id: task.id,
    name: task.name || (task as any).title || '未命名任务',
    start: effectiveStartDate,
    end: effectiveEndDate,
    progress: calculateProgress(task),
    status: task.status || 'todo',
    priority: task.priority || 'medium',
    dependencies: (task as any).dependencies || [],
    type: (task as any).type === 'milestone' ? 'milestone' : 'task',
    color: getTaskColor(task),
    assignee: task.assigned_to || undefined,
  }
}

/**
 * 构建任务层级（处理子任务）
 */
function buildTaskHierarchy(tasks: Task[]): GanttTask[] {
  const taskMap = new Map<string, GanttTask>()
  const rootTasks: GanttTask[] = []

  // 首先转换所有任务
  tasks.forEach((task) => {
    const ganttTask = taskToGanttTask(task)
    taskMap.set(task.id, ganttTask)
  })

  // 然后构建层级关系
  tasks.forEach((task) => {
    const ganttTask = taskMap.get(task.id)!
    const parentId = (task as any).parent_id

    if (parentId && taskMap.has(parentId)) {
      // 是子任务，添加到父任务
      const parent = taskMap.get(parentId)!
      if (!parent.subtasks) {
        parent.subtasks = []
      }
      parent.subtasks.push(ganttTask)
    } else {
      // 是根任务
      rootTasks.push(ganttTask)
    }
  })

  return rootTasks
}

/**
 * 主适配函数：将任务数组转换为甘特图格式
 */
export function tasksToGanttTasks(tasks: Task[]): GanttTask[] {
  if (!tasks || tasks.length === 0) {
    return []
  }

  // 过滤掉无效任务
  const validTasks = tasks.filter((task) => {
    // 至少要有 ID 和名称
    if (!task.id) return false
    if (!task.name && !(task as any).title) return false
    return true
  })

  // 构建层级结构
  return buildTaskHierarchy(validTasks)
}

/**
 * 获取任务的持续时间（天数）
 */
export function getTaskDuration(task: GanttTask): number {
  return differenceInDays(task.end, task.start) + 1
}

/**
 * 检查任务是否逾期
 */
export function isTaskOverdue(task: GanttTask): boolean {
  const now = new Date()
  return task.end < now && task.status !== 'done'
}

/**
 * 计算项目的总体时间范围
 */
export function getProjectTimeRange(tasks: GanttTask[]): {
  start: Date
  end: Date
} {
  if (tasks.length === 0) {
    const now = new Date()
    return {
      start: now,
      end: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
    }
  }

  let earliestStart = tasks[0].start
  let latestEnd = tasks[0].end

  tasks.forEach((task) => {
    if (task.start < earliestStart) {
      earliestStart = task.start
    }
    if (task.end > latestEnd) {
      latestEnd = task.end
    }
  })

  return {
    start: earliestStart,
    end: latestEnd,
  }
}

/**
 * 计算关键路径（简化版）
 */
export function calculateCriticalPath(tasks: GanttTask[]): {
  criticalTasks: GanttTask[]
  duration: number
} {
  // TODO: 实现完整的关键路径算法
  // 目前返回空数组，表示暂无关键路径
  return {
    criticalTasks: [],
    duration: 0,
  }
}

/**
 * 扁平化任务列表（用于虚拟化渲染）
 */
export function flattenTasks(tasks: GanttTask[]): GanttTask[] {
  const flattened: GanttTask[] = []

  function traverse(task: GanttTask) {
    flattened.push(task)
    if (task.subtasks && task.subtasks.length > 0) {
      task.subtasks.forEach(traverse)
    }
  }

  tasks.forEach(traverse)
  return flattened
}

/**
 * 计算任务的浮动时间
 */
export function calculateSlackTime(task: GanttTask, projectEnd: Date): number {
  const today = new Date()
  const taskEnd = task.end

  // 简单的浮动时间计算：项目结束日期 - 任务结束日期
  const slack = Math.max(0, differenceInDays(projectEnd, taskEnd))
  return slack
}

/**
 * 导出甘特图任务数据为JSON（用于调试）
 */
export function exportGanttTasksToJSON(tasks: GanttTask[]): string {
  const exportable = tasks.map((task) => ({
    ...task,
    start: task.start.toISOString(),
    end: task.end.toISOString(),
  }))

  return JSON.stringify(exportable, null, 2)
}
