import { supabase } from '@/lib/supabase/client'
import type { TaskStatus, Priority } from '@/types'

// 子任务服务层 - PRD 2.1.1定义的子任务管理
export const subtaskService = {
  // 获取任务的所有子任务
  async getTaskSubtasks(taskId: string) {
    const { data, error } = await supabase
      .from('subtasks')
      .select('*')
      .eq('task_id', taskId)
      .order('position')

    if (error) {
      console.error('获取子任务失败:', error)
      throw error
    }

    return data || []
  },

  // 创建子任务
  async createSubtask(subtask: {
    task_id: string
    name: string
    description?: string
    status?: TaskStatus
    priority?: Priority
    owner?: string
    estimated_hours?: number
    start_date?: string
    due_date?: string
  }) {
    try {
      // 获取当前用户
      const { data: { user } } = await supabase.auth.getUser()

      // 准备插入数据，处理默认值和类型转换
      const insertData: any = {
        task_id: subtask.task_id,
        name: subtask.name,
        description: subtask.description || '',
        status: subtask.status || 'todo',
        priority: subtask.priority || 'medium',
        owner: subtask.owner || '',
        position: 0, // 将在下面更新
        user_id: user?.id,
        created_by: user?.id,
      }

      // 处理数字字段
      if (subtask.estimated_hours !== undefined) {
        const hours = typeof subtask.estimated_hours === 'string'
          ? parseFloat(subtask.estimated_hours)
          : subtask.estimated_hours
        insertData.estimated_hours = isNaN(hours) ? 0 : hours
      } else {
        insertData.estimated_hours = 0
      }

      // 设置actual_hours默认值
      insertData.actual_hours = 0

      // 处理日期字段
      if (subtask.start_date && subtask.start_date !== '') {
        insertData.start_date = subtask.start_date
      }
      if (subtask.due_date && subtask.due_date !== '') {
        insertData.due_date = subtask.due_date
      }

      // 获取当前最大位置
      const { data: existingSubtasks, error: posError } = await supabase
        .from('subtasks')
        .select('position')
        .eq('task_id', subtask.task_id)
        .order('position', { ascending: false })
        .limit(1)

      if (posError) {
        console.warn('获取子任务位置失败:', posError)
      }

      insertData.position = (existingSubtasks?.[0]?.position ?? -1) + 1

      console.log('准备创建子任务:', insertData)

      const { data, error } = await supabase
        .from('subtasks')
        .insert(insertData)
        .select()
        .single()

      if (error) {
        console.error('创建子任务失败:', {
          error,
          insertData,
          errorMessage: 'message' in error ? error.message : '未知错误',
          errorCode: 'code' in error ? error.code : undefined,
          errorDetails: 'details' in error ? error.details : undefined,
          errorHint: 'hint' in error ? error.hint : undefined
        })
        const message = 'message' in error && typeof error.message === 'string'
          ? error.message
          : '创建子任务失败';
        throw new Error(message)
      }

      console.log('子任务创建成功:', data)
      return data
    } catch (err) {
      console.error('创建子任务异常:', err)
      throw err
    }
  },

  // 更新子任务
  async updateSubtask(subtaskId: string, updates: {
    name?: string
    description?: string
    status?: TaskStatus
    priority?: Priority
    owner?: string
    estimated_hours?: number
    actual_hours?: number
    start_date?: string
    due_date?: string
  }) {
    // 过滤掉空值和undefined，特殊处理数字和日期
    const cleanedUpdates = Object.entries(updates).reduce((acc, [key, value]) => {
      // 跳过 undefined
      if (value === undefined) {
        return acc
      }

      // 对于数字字段，0是有效值
      if ((key === 'estimated_hours' || key === 'actual_hours')) {
        if (typeof value === 'number' && !isNaN(value)) {
          acc[key] = value
        } else if (value === null || value === '') {
          acc[key] = null
        } else if (typeof value === 'string') {
          const numValue = parseFloat(value)
          if (!isNaN(numValue)) {
            acc[key] = numValue
          }
        }
      }
      // 对于日期字段，空字符串转为null
      else if ((key === 'start_date' || key === 'due_date')) {
        acc[key] = value === '' ? null : value
      }
      // 对于描述字段，允许空字符串
      else if (key === 'description') {
        acc[key] = value
      }
      // 对于其他字段，排除空字符串
      else if (value !== '') {
        acc[key] = value
      }

      return acc
    }, {} as any)

    // 确保有更新内容
    if (Object.keys(cleanedUpdates).length === 0) {
      console.warn('没有需要更新的内容')
      return null
    }

    console.log('准备更新子任务:', {
      subtaskId,
      cleanedUpdates
    })

    const { data, error } = await supabase
      .from('subtasks')
      .update(cleanedUpdates)
      .eq('id', subtaskId)
      .select()
      .single()

    if (error) {
      console.error('更新子任务失败:', {
        error,
        subtaskId,
        updates: cleanedUpdates,
        errorMessage: 'message' in error ? error.message : '未知错误',
        errorCode: 'code' in error ? error.code : undefined,
        errorDetails: 'details' in error ? error.details : undefined,
        errorHint: 'hint' in error ? error.hint : undefined
      })
      const message = 'message' in error && typeof error.message === 'string'
        ? error.message
        : '更新子任务失败';
      throw new Error(message)
    }

    console.log('子任务更新成功:', data)
    return data
  },

  // 删除子任务
  async deleteSubtask(subtaskId: string) {
    const { error } = await supabase
      .from('subtasks')
      .delete()
      .eq('id', subtaskId)

    if (error) {
      console.error('删除子任务失败:', error)
      throw error
    }

    return true
  },

  // 更新子任务状态
  async updateSubtaskStatus(subtaskId: string, status: TaskStatus) {
    return this.updateSubtask(subtaskId, { status })
  },

  // 更新子任务位置（用于排序）
  async updateSubtaskPosition(subtaskId: string, newPosition: number) {
    const { data, error } = await supabase
      .from('subtasks')
      .update({ position: newPosition })
      .eq('id', subtaskId)
      .select()
      .single()

    if (error) {
      console.error('更新子任务位置失败:', error)
      throw error
    }

    return data
  },

  // 批量更新子任务位置
  async reorderSubtasks(taskId: string, subtaskIds: string[]) {
    // 使用批量更新代替 upsert，避免类型问题
    const promises = subtaskIds.map((id, index) =>
      supabase
        .from('subtasks')
        .update({ position: index })
        .eq('id', id)
    )

    const results = await Promise.all(promises)
    const errors = results.filter(r => r.error).map(r => r.error)

    if (errors.length > 0) {
      console.error('重新排序子任务失败:', errors[0])
      throw errors[0]
    }

    return true
  },

  // 将子任务升级为任务
  async promoteToTask(subtaskId: string, projectId: string) {
    // 1. 获取子任务信息
    const { data: subtask, error: fetchError } = await supabase
      .from('subtasks')
      .select('*')
      .eq('id', subtaskId)
      .single()

    if (fetchError || !subtask) {
      console.error('获取子任务失败:', fetchError)
      throw fetchError
    }

    // 2. 创建新任务
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      throw new Error('用户未登录')
    }

    const { data: newTask, error: createError } = await supabase
      .from('tasks')
      .insert({
        project_id: projectId,
        name: subtask.name,
        description: subtask.description,
        status: subtask.status,
        priority: subtask.priority,
        owner: subtask.owner,
        estimated_hours: subtask.estimated_hours,
        actual_hours: subtask.actual_hours,
        start_date: subtask.start_date,
        due_date: subtask.due_date,
        user_id: user.id,
        created_by: user.id,
      })
      .select()
      .single()

    if (createError) {
      console.error('创建任务失败:', createError)
      throw createError
    }

    // 3. 删除原子任务
    const { error: deleteError } = await supabase
      .from('subtasks')
      .delete()
      .eq('id', subtaskId)

    if (deleteError) {
      console.error('删除子任务失败:', deleteError)
      // 回滚：删除刚创建的任务
      await supabase.from('tasks').delete().eq('id', newTask.id)
      throw deleteError
    }

    return newTask
  },

  // 获取子任务依赖关系
  async getSubtaskDependencies(subtaskId: string) {
    const { data, error } = await supabase
      .from('subtask_dependencies')
      .select(`
        *,
        predecessor:subtasks!predecessor_id(id, name, status),
        successor:subtasks!successor_id(id, name, status)
      `)
      .or(`predecessor_id.eq.${subtaskId},successor_id.eq.${subtaskId}`)

    if (error) {
      console.error('获取子任务依赖失败:', error)
      throw error
    }

    return data || []
  },

  // 创建子任务依赖
  async createDependency(predecessorId: string, successorId: string, type: string = 'finish_to_start') {
    const { data, error } = await supabase
      .from('subtask_dependencies')
      .insert({
        predecessor_id: predecessorId,
        successor_id: successorId,
        dependency_type: type,
      })
      .select()
      .single()

    if (error) {
      console.error('创建依赖关系失败:', error)
      throw error
    }

    return data
  },

  // 删除子任务依赖
  async deleteDependency(dependencyId: string) {
    const { error } = await supabase
      .from('subtask_dependencies')
      .delete()
      .eq('id', dependencyId)

    if (error) {
      console.error('删除依赖关系失败:', error)
      throw error
    }

    return true
  },

  // 检查循环依赖
  async checkCircularDependency(predecessorId: string, successorId: string): Promise<boolean> {
    // 简单的循环检测：检查 successor 是否已经是 predecessor 的前置任务
    const { data } = await supabase
      .from('subtask_dependencies')
      .select('id')
      .eq('predecessor_id', successorId)
      .eq('successor_id', predecessorId)
      .single()

    return !!data
  },
}