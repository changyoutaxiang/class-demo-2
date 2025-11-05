/**
 * 甘特图数据适配器
 * 将数据库任务转换为甘特图格式
 */

import { Task, GanttTask } from '@/types'

/**
 * 任务状态到颜色的映射
 */
const statusColorMap: Record<string, string> = {
  todo: '#6b7280', // 灰色
  in_progress: '#3b82f6', // 蓝色
  done: '#10b981', // 绿色
  blocked: '#ef4444', // 红色
  pending: '#f59e0b', // 黄色
  cancelled: '#6b7280', // 灰色
}

/**
 * 优先级到颜色的映射
 */
const priorityColorMap: Record<string, string> = {
  urgent: '#ef4444', // 红色
  high: '#f97316', // 橙色
  medium: '#3b82f6', // 蓝色
  low: '#6b7280', // 灰色
}

/**
 * 任务颜色映射
 */
function getTaskColor(task: Task): string {
  // 优先使用状态颜色
  if (task.status && statusColorMap[task.status]) {
    return statusColorMap[task.status]
  }

  // 其次使用优先级颜色
  if (task.priority && priorityColorMap[task.priority]) {
    return priorityColorMap[task.priority]
  }

  // 默认颜色
  return '#6366f1' // 靛蓝色
}

/**
 * 计算任务进度
 * 如果没有明确进度，根据状态估算
 */
function getTaskProgress(task: Task): number {
  // 如果有明确的 completed_subtask_count，使用子任务进度
  if (task.subtask_count && task.subtask_count > 0 && task.completed_subtask_count !== null) {
    return Math.round((task.completed_subtask_count / task.subtask_count) * 100)
  }

  // 根据状态估算进度
  switch (task.status) {
    case 'done':
      return 100
    case 'in_progress':
      return 50
    case 'blocked':
      return 30
    case 'todo':
      return 0
    default:
      return 0
  }
}

/**
 * 获取任务的开始日期
 */
function getTaskStartDate(task: Task): Date | null {
  if (task.start_date) {
    return new Date(task.start_date)
  }

  // 如果没有开始日期，使用创建日期
  if (task.created_at) {
    return new Date(task.created_at)
  }

  // 最后使用当前日期
  return new Date()
}

/**
 * 获取任务的结束日期
 */
function getTaskEndDate(task: Task): Date | null {
  if (task.end_date) {
    return new Date(task.end_date)
  }

  // 如果没有结束日期，使用 due_date
  if (task.due_date) {
    return new Date(task.due_date)
  }

  // 如果都没有，使用开始日期 + 1天
  const startDate = getTaskStartDate(task)
  if (startDate) {
    const endDate = new Date(startDate)
    endDate.setDate(endDate.getDate() + 1)
    return endDate
  }

  return null
}

/**
 * 将数据库任务转换为甘特图任务格式
 *
 * @param tasks 数据库任务列表
 * @returns 甘特图任务列表
 */
export function tasksToGanttTasks(tasks: Task[]): GanttTask[] {
  if (!tasks || tasks.length === 0) {
    return []
  }

  return tasks.map((task) => {
    const startDate = getTaskStartDate(task)
    const endDate = getTaskEndDate(task)

    return {
      id: task.id,
      name: task.name,
      start: startDate || new Date(),
      end: endDate || new Date(),
      progress: getTaskProgress(task),
      color: getTaskColor(task),
      type: 'task' as const,
    }
  })
}

/**
 * 将单个任务转换为甘特图任务格式
 *
 * @param task 数据库任务
 * @returns 甘特图任务
 */
export function taskToGanttTask(task: Task): GanttTask {
  const tasks = tasksToGanttTasks([task])
  return tasks[0]
}

/**
 * 将甘特图任务转换回数据库任务格式
 * 注意：这是单向转换，通常甘特图用于显示，不回写
 *
 * @param ganttTask 甘特图任务
 * @returns 数据库任务更新数据
 */
export function ganttTaskToTaskUpdate(ganttTask: GanttTask): Partial<Task> {
  return {
    start_date: ganttTask.start.toISOString(),
    end_date: ganttTask.end.toISOString(),
    // 注意：进度更新可能需要特殊处理，因为需要更新 completed_subtask_count
  }
}
