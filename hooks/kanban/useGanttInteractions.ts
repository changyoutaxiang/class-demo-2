/**
 * 甘特图交互Hook
 *
 * 处理甘特图中的拖拽、时间调整等交互功能
 */

import { useState, useCallback, useRef } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { addDays, differenceInDays, format, isValid, parseISO } from 'date-fns'
import type { Task } from '@/types'
import type { GanttTask } from '@/lib/adapters/gantt-adapter'
import { tasksToGanttTasks, getTaskDuration } from '@/lib/adapters/gantt-adapter'

interface DragPreview {
  taskId: string
  taskName: string
  originalStart: Date
  originalEnd: Date
  newStart: Date
  newEnd: Date
  duration: number
}

interface UseGanttInteractionsOptions {
  tasks: Task[]
  projectId: string
  projectStartDate?: string | null
  projectEndDate?: string | null
  onTaskUpdate?: (taskId: string, updates: Partial<Task>) => void
}

interface UpdateTaskDatesParams {
  taskId: string
  startDate: string
  endDate: string
}

interface UseGanttInteractionsReturn {
  // 拖拽状态
  isDragging: boolean
  dragPreview: DragPreview | null
  dragConstraints: {
    minDate: Date
    maxDate: Date
  }

  // 拖拽处理器
  handleDragStart: (task: GanttTask) => void
  handleDragMove: (task: GanttTask, deltaDays: number, timeRange: { start: Date; end: Date }, snapToGrid: boolean) => void
  handleDragEnd: (task: GanttTask) => Promise<void>

  // 验证函数
  validateDrag: (task: GanttTask, newStart: Date, newEnd: Date) => {
    isValid: boolean
    reason?: string
  }

  // 工具函数
  snapToGrid: (date: Date, gridSize: 'day' | 'week' | 'month') => Date
}

/**
 * 甘特图交互Hook
 */
export function useGanttInteractions(
  options: UseGanttInteractionsOptions
): UseGanttInteractionsReturn {
  const { tasks, projectId, projectStartDate, projectEndDate } = options
  const queryClient = useQueryClient()

  // 拖拽状态
  const [isDragging, setIsDragging] = useState(false)
  const [dragPreview, setDragPreview] = useState<DragPreview | null>(null)
  const dragStartTime = useRef<Date | null>(null)

  // 计算项目约束日期
  const projectMinDate = projectStartDate && isValid(parseISO(projectStartDate))
    ? parseISO(projectStartDate)
    : new Date('1970-01-01')

  const projectMaxDate = projectEndDate && isValid(parseISO(projectEndDate))
    ? parseISO(projectEndDate)
    : new Date('2100-12-31')

  /**
   * 日期对齐到网格
   */
  const snapToGrid = useCallback((date: Date, gridSize: 'day' | 'week' | 'month'): Date => {
    const result = new Date(date)

    switch (gridSize) {
      case 'day':
        // 保持原样（已经是天级精度）
        break
      case 'week':
        // 对齐到周一
        const day = result.getDay()
        const diff = day === 0 ? -6 : 1 - day // 将周日(0)调整为-6，其他调整为到周一的距离
        result.setDate(result.getDate() + diff)
        break
      case 'month':
        // 对齐到月初
        result.setDate(1)
        break
    }

    return result
  }, [])

  /**
   * 计算约束日期
   */
  const getDragConstraints = useCallback((task: GanttTask) => {
    const taskDuration = getTaskDuration(task)
    const minDate = projectMinDate
    const maxDate = addDays(projectMaxDate, -taskDuration + 1)

    return {
      minDate,
      maxDate,
    }
  }, [projectMinDate, projectMaxDate])

  /**
   * 验证拖拽是否有效
   */
  const validateDrag = useCallback(
    (task: GanttTask, newStart: Date, newEnd: Date) => {
      // 检查日期有效性
      if (!isValid(newStart) || !isValid(newEnd)) {
        return { isValid: false, reason: '日期无效' }
      }

      // 检查结束日期不早于开始日期
      if (newEnd < newStart) {
        return { isValid: false, reason: '结束日期不能早于开始日期' }
      }

      // 检查最小持续时间（1天）
      const duration = differenceInDays(newEnd, newStart) + 1
      if (duration < 1) {
        return { isValid: false, reason: '任务持续时间不能少于1天' }
      }

      // 检查项目边界
      if (newStart < projectMinDate) {
        return { isValid: false, reason: '不能早于项目开始日期' }
      }

      if (newEnd > projectMaxDate) {
        return { isValid: false, reason: '不能晚于项目结束日期' }
      }

      return { isValid: true }
    },
    [projectMinDate, projectMaxDate]
  )

  /**
   * 开始拖拽
   */
  const handleDragStart = useCallback((task: GanttTask) => {
    setIsDragging(true)
    dragStartTime.current = new Date()
    setDragPreview({
      taskId: task.id,
      taskName: task.name,
      originalStart: task.start,
      originalEnd: task.end,
      newStart: task.start,
      newEnd: task.end,
      duration: getTaskDuration(task),
    })
  }, [])

  /**
   * 拖拽移动
   */
  const handleDragMove = useCallback(
    (task: GanttTask, deltaDays: number, timeRange: { start: Date; end: Date }, snapToGridEnabled: boolean) => {
      if (!isDragging || !dragStartTime.current) return

      const taskDuration = getTaskDuration(task)
      let newStart = addDays(task.start, deltaDays)
      let newEnd = addDays(newStart, taskDuration - 1)

      // 对齐到网格
      if (snapToGridEnabled) {
        newStart = snapToGrid(newStart, 'day')
        newEnd = snapToGrid(newEnd, 'day')
      }

      // 应用约束
      const constraints = getDragConstraints(task)
      if (newStart < constraints.minDate) {
        newStart = constraints.minDate
        newEnd = addDays(newStart, taskDuration - 1)
      }
      if (newEnd > constraints.maxDate) {
        newEnd = constraints.maxDate
        newStart = addDays(newEnd, -taskDuration + 1)
      }

      setDragPreview((prev) =>
        prev
          ? {
              ...prev,
              newStart,
              newEnd,
            }
          : null
      )
    },
    [isDragging, getDragConstraints, snapToGrid]
  )

  /**
   * 数据库更新Mutation
   */
  const updateTaskMutation = useMutation({
    mutationFn: async ({ taskId, startDate, endDate }: UpdateTaskDatesParams) => {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          start_date: startDate,
          due_date: endDate,
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || '更新任务失败')
      }

      return response.json()
    },

    onMutate: async ({ taskId, startDate, endDate }) => {
      // 取消相关查询
      await queryClient.cancelQueries({ queryKey: ['tasks', projectId] })

      // 获取之前的快照
      const previousTasks = queryClient.getQueryData(['tasks', projectId])

      // 乐观更新
      queryClient.setQueryData(['tasks', projectId], (old: any) => {
        if (!old?.tasks) return old
        return {
          ...old,
          tasks: old.tasks.map((task: Task) =>
            task.id === taskId
              ? {
                  ...task,
                  start_date: startDate,
                  due_date: endDate,
                }
              : task
          ),
        }
      })

      return { previousTasks }
    },

    onError: (error, { taskId }, context) => {
      // 回滚到之前的数据
      if (context?.previousTasks) {
        queryClient.setQueryData(['tasks', projectId], context.previousTasks)
      }
      toast.error(`更新任务失败: ${error.message}`, {
        id: `task-${taskId}`,
      })
    },

    onSuccess: (data, { taskId }) => {
      toast.success('任务时间已更新', {
        id: `task-${taskId}`,
      })

      // 调用外部回调
      options.onTaskUpdate?.(taskId, {
        start_date: data.start_date,
        due_date: data.due_date,
      })
    },

    onSettled: () => {
      // 重新获取数据
      queryClient.invalidateQueries({ queryKey: ['tasks', projectId] })
    },
  })

  /**
   * 结束拖拽
   */
  const handleDragEnd = useCallback(
    async (task: GanttTask) => {
      if (!dragPreview) {
        setIsDragging(false)
        return
      }

      const { newStart, newEnd, originalStart, originalEnd } = dragPreview

      // 检查是否有实际变更
      const hasChanges =
        newStart.getTime() !== originalStart.getTime() ||
        newEnd.getTime() !== originalEnd.getTime()

      // 如果没有变化，直接结束拖拽
      if (!hasChanges) {
        setIsDragging(false)
        setDragPreview(null)
        dragStartTime.current = null
        return
      }

      // 验证拖拽结果
      const validation = validateDrag(task, newStart, newEnd)
      if (!validation.isValid) {
        toast.error(`无法更新任务: ${validation.reason}`, {
          id: `task-${task.id}`,
        })
        setIsDragging(false)
        setDragPreview(null)
        dragStartTime.current = null
        return
      }

      // 执行数据库更新
      try {
        await updateTaskMutation.mutateAsync({
          taskId: task.id,
          startDate: newStart.toISOString(),
          endDate: newEnd.toISOString(),
        })
      } catch (error) {
        // 错误已在mutation中处理
      } finally {
        setIsDragging(false)
        setDragPreview(null)
        dragStartTime.current = null
      }
    },
    [dragPreview, updateTaskMutation, validateDrag, projectId]
  )

  return {
    isDragging,
    dragPreview,
    dragConstraints: getDragConstraints({} as GanttTask),
    handleDragStart,
    handleDragMove,
    handleDragEnd,
    validateDrag,
    snapToGrid: (date: Date, gridSize: 'day' | 'week' | 'month') => snapToGrid(date, gridSize),
  }
}

/**
 * 计算拖拽的日期偏移
 */
export function calculateDragDelta(
  event: PointerEvent | MouseEvent | TouchEvent,
  timelineStart: Date,
  pixelsPerDay: number
): number {
  let deltaX: number

  if ('clientX' in event) {
    deltaX = event.clientX - (event as MouseEvent).clientX
  } else {
    deltaX = 0
  }

  // 简化版：使用pageX作为参考
  if ('pageX' in event) {
    deltaX = event.pageX - (event as any).startPageX
  }

  // 转换为天数（需要从父组件传入初始pageX）
  const deltaDays = deltaX / pixelsPerDay
  return Math.round(deltaDays)
}

/**
 * 格式化日期范围显示
 */
export function formatDateRange(start: Date, end: Date): string {
  const startStr = format(start, 'MM/dd')
  const endStr = format(end, 'MM/dd')

  if (start.getFullYear() !== end.getFullYear()) {
    return `${format(start, 'yyyy/MM/dd')} - ${format(end, 'yyyy/MM/dd')}`
  }

  if (start.getMonth() !== end.getMonth()) {
    return `${format(start, 'MM/dd')} - ${format(end, 'MM/dd')}`
  }

  return `${startStr} - ${endStr}`
}
