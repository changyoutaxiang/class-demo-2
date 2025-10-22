import { supabase } from '@/lib/supabase/client'
import { Task, TaskStatus, Priority } from '@/types'

export const taskService = {
  // 获取项目的所有任务
  async getProjectTasks(projectId: string) {
    const { data, error } = await (supabase
      .from('tasks') as any)
      .select('*')
      .eq('project_id', projectId)
      .order('position', { ascending: true })

    if (error) throw error
    return data
  },

  // 获取单个任务
  async getTask(taskId: string) {
    const { data, error } = await (supabase
      .from('tasks') as any)
      .select('*')
      .eq('id', taskId)
      .single()

    if (error) throw error
    return data
  },

  // 创建任务
  async createTask(task: {
    project_id: string
    name: string
    description?: string
    status?: TaskStatus
    priority?: Priority
    /** @deprecated 使用 assigned_to 代替 */
    owner?: string
    /** 任务负责人 UUID，关联 auth.users.id */
    assigned_to?: string | null
    estimated_hours?: number
    start_date?: string
    due_date?: string
    doc_url?: string
    estimated_cost?: number
    actual_cost?: number
  }) {
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      throw new Error('用户未登录')
    }

    // 清理空字符串: PostgreSQL UUID 字段不接受空字符串,必须转换为 null
    const cleanedTask = {
      ...task,
      assigned_to: task.assigned_to === '' ? null : task.assigned_to,
      status: task.status || 'todo',
      priority: task.priority || 'medium',
      user_id: user.id,
      created_by: user.id
    }

    const { data, error } = await (supabase
      .from('tasks') as any)
      .insert([cleanedTask])
      .select()
      .single()

    if (error) throw error
    return data
  },

  // 更新任务
  async updateTask(taskId: string, updates: Partial<Task>) {
    // 清理空字符串: PostgreSQL UUID 字段不接受空字符串,必须转换为 null
    const cleanedUpdates = { ...updates }
    if ('assigned_to' in cleanedUpdates && cleanedUpdates.assigned_to === '') {
      cleanedUpdates.assigned_to = null as any
    }

    const { data, error } = await (supabase
      .from('tasks') as any)
      .update(cleanedUpdates)
      .eq('id', taskId)
      .select()
      .single()

    if (error) throw error
    return data
  },

  // 更新任务状态
  async updateTaskStatus(taskId: string, status: TaskStatus) {
    const { data, error } = await (supabase
      .from('tasks') as any)
      .update({ status })
      .eq('id', taskId)
      .select()
      .single()

    if (error) throw error
    return data
  },

  // 更新任务位置（用于拖拽排序）
  async updateTaskPosition(taskId: string, newPosition: number, newStatus?: TaskStatus) {
    const updates: any = { position: newPosition }
    if (newStatus) {
      updates.status = newStatus
    }

    const { data, error } = await (supabase
      .from('tasks') as any)
      .update(updates)
      .eq('id', taskId)
      .select()
      .single()

    if (error) throw error
    return data
  },

  // 批量更新任务位置
  async batchUpdatePositions(updates: Array<{ id: string; position: number }>) {
    const promises = updates.map(({ id, position }) =>
      (supabase
        .from('tasks') as any)
        .update({ position })
        .eq('id', id)
    )

    const results = await Promise.all(promises)

    // 检查是否有错误
    const errors = results.filter((r: any) => r.error).map((r: any) => r.error)
    if (errors.length > 0) {
      throw new Error('Failed to update some task positions')
    }

    return true
  },

  // 删除任务
  async deleteTask(taskId: string) {
    const { error } = await (supabase
      .from('tasks') as any)
      .delete()
      .eq('id', taskId)

    if (error) throw error
    return true
  },

  // 获取看板数据（按状态分组）
  async getKanbanData(projectId: string) {
    const { data, error } = await (supabase
      .from('tasks') as any)
      .select(`
        *,
        assignee:users!assigned_to(name, email, avatar)
      `)
      .eq('project_id', projectId)
      .order('position', { ascending: true })

    if (error) throw error

    // 按状态分组，并格式化负责人信息
    const kanbanData: Record<TaskStatus, any[]> = {
      planning: [],
      todo: [],
      in_progress: [],
      done: []
    }

    data?.forEach((task: any) => {
      if (kanbanData[task.status as TaskStatus]) {
        // 如果有负责人信息，展平到 task 对象中（保持向后兼容）
        if (task.assignee && typeof task.assignee === 'object') {
          const assigneeObj = task.assignee;
          // 将对象转换为字符串，供卡片显示使用
          task.assignee = assigneeObj.name || assigneeObj.email || '未知用户';
          task.assignee_email = assigneeObj.email;
          task.assignee_avatar = assigneeObj.avatar;
        } else if (task.assigned_to && !task.assignee) {
          // JOIN 返回 null（用户不存在或已删除），但有 assigned_to UUID
          task.assignee = '未知用户';
        }
        kanbanData[task.status as TaskStatus].push(task)
      }
    })

    return kanbanData
  },

  // 搜索任务
  async searchTasks(projectId: string, searchTerm: string) {
    const { data, error } = await (supabase
      .from('tasks') as any)
      .select('*')
      .eq('project_id', projectId)
      .ilike('name', `%${searchTerm}%`)
      .order('position', { ascending: true })

    if (error) throw error
    return data
  },

  // 获取任务统计
  async getTaskStats(projectId: string) {
    const { data, error } = await (supabase
      .from('tasks') as any)
      .select('status, priority')
      .eq('project_id', projectId)

    if (error) throw error

    const stats = {
      total: data?.length || 0,
      byStatus: {} as Record<string, number>,
      byPriority: {} as Record<string, number>,
      completionRate: 0
    }

    data?.forEach((task: any) => {
      // 统计状态
      if (task.status) {
        stats.byStatus[task.status] = (stats.byStatus[task.status] || 0) + 1
      }
      // 统计优先级
      if (task.priority) {
        stats.byPriority[task.priority] = (stats.byPriority[task.priority] || 0) + 1
      }
    })

    // 计算完成率
    stats.completionRate = stats.total > 0
      ? (stats.byStatus['done'] || 0) / stats.total * 100
      : 0

    return stats
  },

  // 转移任务到另一个项目
  async transferTask(taskId: string, targetProjectId: string) {
    const response = await fetch(`/api/tasks/${taskId}/transfer`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        target_project_id: targetProjectId
      })
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error || '转移任务失败')
    }

    return await response.json()
  }
}