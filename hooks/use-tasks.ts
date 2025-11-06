import { useState, useEffect, useCallback } from 'react'
import { taskService } from '@/lib/services/tasks'
import { TaskStatus } from '@/types'
import { Tables } from '@/lib/supabase/database.types'
import { toast } from 'sonner'

// ✅ 使用 Supabase 生成的类型，确保与数据库一致
type Task = Tables<'tasks'>

export function useTasks(projectId?: string) {
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // 加载任务
  const loadTasks = useCallback(async () => {
    if (!projectId) return

    setLoading(true)
    setError(null)
    try {
      const data = await taskService.getProjectTasks(projectId)
      setTasks(data || [])
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    } catch (err) {
      setError('Failed to load tasks')
      toast.error('Failed to load tasks')
    } finally {
      setLoading(false)
    }
  }, [projectId])

  // 创建任务
  const createTask = useCallback(async (taskData: {
    name: string
    description?: string
    status?: TaskStatus
    priority?: 'low' | 'medium' | 'high' | 'urgent'
    owner?: string
    estimated_hours?: number
    start_date?: string
    due_date?: string
    doc_url?: string
  }) => {
    if (!projectId) return null

    try {
      const newTask = await taskService.createTask({
        ...taskData,
        project_id: projectId
      })
      setTasks(prev => [...prev, newTask])
      toast.success('Task created successfully')
      return newTask
    } catch (err) {
      toast.error('Failed to create task')
      throw err
    }
  }, [projectId])

  // 更新任务
  const updateTask = useCallback(async (taskId: string, updates: Partial<Task>) => {
    try {
      const updatedTask = await taskService.updateTask(taskId, updates)
      setTasks(prev => prev.map(t => t.id === taskId ? updatedTask : t))
      toast.success('Task updated successfully')
      return updatedTask
    } catch (err) {
      toast.error('Failed to update task')
      throw err
    }
  }, [])

  // 更新任务状态
  const updateTaskStatus = useCallback(async (taskId: string, status: TaskStatus) => {
    try {
      const updatedTask = await taskService.updateTaskStatus(taskId, status)
      setTasks(prev => prev.map(t => t.id === taskId ? updatedTask : t))
      return updatedTask
    } catch (err) {
      toast.error('Failed to update task status')
      throw err
    }
  }, [])

  // 删除任务
  const deleteTask = useCallback(async (taskId: string) => {
    try {
      await taskService.deleteTask(taskId)
      setTasks(prev => prev.filter(t => t.id !== taskId))
      toast.success('Task deleted successfully')
    } catch (err) {
      toast.error('Failed to delete task')
      throw err
    }
  }, [])

  // 加载数据
  useEffect(() => {
    loadTasks()
  }, [loadTasks])

  return {
    tasks,
    loading,
    error,
    createTask,
    updateTask,
    updateTaskStatus,
    deleteTask,
    reload: loadTasks
  }
}

export function useKanbanTasks(projectId?: string) {
  const [kanbanData, setKanbanData] = useState<{
    todo: Task[];
    in_progress: Task[];
    done: Task[];
  }>({
    todo: [],
    in_progress: [],
    done: []
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // 加载看板数据
  const loadKanbanData = useCallback(async () => {
    if (!projectId) return

    setLoading(true)
    setError(null)
    try {
      const data = await taskService.getKanbanData(projectId)
      setKanbanData(data)
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    } catch (err) {
      setError('Failed to load kanban data')
      toast.error('Failed to load kanban data')
    } finally {
      setLoading(false)
    }
  }, [projectId])

  // 移动任务
  const moveTask = useCallback(async (
    taskId: string,
    sourceStatus: 'todo' | 'in_progress' | 'done',
    targetStatus: 'todo' | 'in_progress' | 'done',
    targetPosition: number
  ) => {
    // 乐观更新UI
    const sourceItems = [...kanbanData[sourceStatus]]
    const targetItems = sourceStatus === targetStatus
      ? sourceItems
      : [...kanbanData[targetStatus]]

    // 从源列表中移除
    const taskIndex = sourceItems.findIndex(t => t.id === taskId)
    const [movedTask] = sourceItems.splice(taskIndex, 1)

    // 添加到目标列表
    if (sourceStatus === targetStatus) {
      sourceItems.splice(targetPosition, 0, movedTask)
      setKanbanData(prev => ({
        ...prev,
        [sourceStatus]: sourceItems
      }))
    } else {
      targetItems.splice(targetPosition, 0, { ...movedTask, status: targetStatus as TaskStatus })
      setKanbanData(prev => ({
        ...prev,
        [sourceStatus]: sourceItems,
        [targetStatus]: targetItems
      }))
    }

    // 更新服务器
    try {
      await taskService.updateTaskPosition(taskId, targetPosition, targetStatus as TaskStatus)
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    } catch (err) {
      // 如果失败，重新加载数据
      loadKanbanData()
      toast.error('Failed to move task')
    }
  }, [kanbanData, loadKanbanData])

  // 加载数据
  useEffect(() => {
    loadKanbanData()
  }, [loadKanbanData])

  return {
    kanbanData,
    loading,
    error,
    moveTask,
    reload: loadKanbanData
  }
}