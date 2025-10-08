/**
 * Tasks 服务单元测试
 * 
 * 测试覆盖：
 * - getProjectTasks
 * - getTask
 * - createTask (默认值处理)
 * - updateTask
 * - updateTaskStatus
 * - updateTaskPosition
 * - batchUpdatePositions
 * - deleteTask
 * - getKanbanData (按状态分组)
 * - searchTasks
 * - getTaskStats
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { taskService } from './tasks'
import { resetSupabaseMock, setTableResponses, setMockAuthUser } from '../../tests/test-utils/supabaseMock'
import { tasks, allTasks } from '../../tests/fixtures/tasks'
import { testUser } from '../../tests/fixtures/users'

// Mock Supabase client
vi.mock('@/lib/supabase/client', async () => {
  const { supabaseMock } = await import('../../tests/test-utils/supabaseMock')
  return { supabase: supabaseMock }
})

describe('Tasks Service', () => {
  beforeEach(() => {
    resetSupabaseMock()
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('getProjectTasks()', () => {
    it('应该成功获取项目的所有任务（按 position 升序）', async () => {
      setTableResponses('tasks', {
        select: { data: allTasks, error: null },
      })

      const result = await taskService.getProjectTasks('proj_001')

      expect(result).toEqual(allTasks)
      expect(result).toHaveLength(6)
    })

    it('应该处理空任务列表', async () => {
      setTableResponses('tasks', {
        select: { data: [], error: null },
      })

      const result = await taskService.getProjectTasks('proj_001')

      expect(result).toEqual([])
    })

    it('应该处理数据库错误', async () => {
      setTableResponses('tasks', {
        select: { data: null, error: new Error('DB error') },
      })

      await expect(
        taskService.getProjectTasks('proj_001')
      ).rejects.toThrow()
    })
  })

  describe('getTask()', () => {
    it('应该成功获取单个任务', async () => {
      setTableResponses('tasks', {
        single: { data: tasks.todo, error: null },
      })

      const result = await taskService.getTask('task_002')

      expect(result).toEqual(tasks.todo)
      expect(result.id).toBe('task_002')
    })

    it('应该处理任务不存在的情况', async () => {
      setTableResponses('tasks', {
        single: { data: null, error: { code: 'PGRST116' } },
      })

      await expect(
        taskService.getTask('non_existent')
      ).rejects.toThrow()
    })

    it('应该处理数据库错误', async () => {
      setTableResponses('tasks', {
        single: { data: null, error: new Error('DB error') },
      })

      await expect(
        taskService.getTask('task_002')
      ).rejects.toThrow()
    })
  })

  describe('createTask()', () => {
    it('应该成功创建任务（包含所有字段）', async () => {
      const newTask = {
        id: 'task_new',
        project_id: 'proj_001',
        name: '新任务',
        description: '任务描述',
        status: 'in_progress',
        priority: 'high',
        owner: 'u_test_001',
        user_id: 'u_test_001',
        created_by: 'u_test_001',
      }

      setMockAuthUser(testUser)
      setTableResponses('tasks', {
        insert: { data: newTask, error: null },
      })

      const result = await taskService.createTask({
        project_id: 'proj_001',
        name: '新任务',
        description: '任务描述',
        status: 'in_progress',
        priority: 'high',
        owner: 'u_test_001',
      })

      expect(result).toEqual(newTask)
      expect(result.user_id).toBe('u_test_001')
      expect(result.created_by).toBe('u_test_001')
    })

    it('应该使用默认状态和优先级（status=todo, priority=medium）', async () => {
      const newTask = {
        id: 'task_new',
        project_id: 'proj_001',
        name: '新任务',
        status: 'todo',
        priority: 'medium',
        user_id: 'u_test_001',
        created_by: 'u_test_001',
      }

      setMockAuthUser(testUser)
      setTableResponses('tasks', {
        insert: { data: newTask, error: null },
      })

      const result = await taskService.createTask({
        project_id: 'proj_001',
        name: '新任务',
      })

      expect(result.status).toBe('todo')
      expect(result.priority).toBe('medium')
    })

    it('应该自动添加 user_id 和 created_by', async () => {
      const newTask = {
        id: 'task_new',
        project_id: 'proj_001',
        name: '新任务',
        user_id: 'u_test_001',
        created_by: 'u_test_001',
      }

      setMockAuthUser(testUser)
      setTableResponses('tasks', {
        insert: { data: newTask, error: null },
      })

      const result = await taskService.createTask({
        project_id: 'proj_001',
        name: '新任务',
      })

      expect(result.user_id).toBe('u_test_001')
      expect(result.created_by).toBe('u_test_001')
    })

    it('应该在用户未登录时抛出错误', async () => {
      setMockAuthUser(null)

      await expect(
        taskService.createTask({
          project_id: 'proj_001',
          name: '新任务',
        })
      ).rejects.toThrow('用户未登录')
    })

    it('应该处理数据库插入错误', async () => {
      setMockAuthUser(testUser)
      setTableResponses('tasks', {
        insert: { data: null, error: new Error('Insert failed') },
      })

      await expect(
        taskService.createTask({
          project_id: 'proj_001',
          name: '新任务',
        })
      ).rejects.toThrow()
    })
  })

  describe('updateTask()', () => {
    it('应该成功更新任务（部分字段）', async () => {
      const updatedTask = {
        ...tasks.todo,
        name: '更新后的任务名',
        description: '更新后的描述',
      }

      setTableResponses('tasks', {
        update: { data: updatedTask, error: null },
      })

      const result = await taskService.updateTask('task_002', {
        name: '更新后的任务名',
        description: '更新后的描述',
      })

      expect(result.name).toBe('更新后的任务名')
      expect(result.description).toBe('更新后的描述')
    })

    it('应该处理数据库更新错误', async () => {
      setTableResponses('tasks', {
        update: { data: null, error: new Error('Update failed') },
      })

      await expect(
        taskService.updateTask('task_002', { name: '新名称' })
      ).rejects.toThrow()
    })
  })

  describe('updateTaskStatus()', () => {
    it('应该成功更新任务状态', async () => {
      const updatedTask = {
        ...tasks.todo,
        status: 'in_progress',
      }

      setTableResponses('tasks', {
        update: { data: updatedTask, error: null },
      })

      const result = await taskService.updateTaskStatus('task_002', 'in_progress')

      expect(result.status).toBe('in_progress')
    })

    it('应该处理数据库更新错误', async () => {
      setTableResponses('tasks', {
        update: { data: null, error: new Error('Update failed') },
      })

      await expect(
        taskService.updateTaskStatus('task_002', 'in_progress')
      ).rejects.toThrow()
    })
  })

  describe('updateTaskPosition()', () => {
    it('应该成功更新任务位置（仅 position）', async () => {
      const updatedTask = {
        ...tasks.todo,
        position: 5,
      }

      setTableResponses('tasks', {
        update: { data: updatedTask, error: null },
      })

      const result = await taskService.updateTaskPosition('task_002', 5)

      expect(result.position).toBe(5)
    })

    it('应该同时更新 position 和 status', async () => {
      const updatedTask = {
        ...tasks.todo,
        position: 3,
        status: 'done',
      }

      setTableResponses('tasks', {
        update: { data: updatedTask, error: null },
      })

      const result = await taskService.updateTaskPosition('task_002', 3, 'done')

      expect(result.position).toBe(3)
      expect(result.status).toBe('done')
    })

    it('应该处理数据库更新错误', async () => {
      setTableResponses('tasks', {
        update: { data: null, error: new Error('Update failed') },
      })

      await expect(
        taskService.updateTaskPosition('task_002', 5)
      ).rejects.toThrow()
    })
  })

  describe('batchUpdatePositions()', () => {
    it('应该成功批量更新任务位置', async () => {
      setTableResponses('tasks', {
        update: { data: { id: 'task_001', position: 0 }, error: null },
      })

      const updates = [
        { id: 'task_001', position: 0 },
        { id: 'task_002', position: 1 },
        { id: 'task_003', position: 2 },
      ]

      const result = await taskService.batchUpdatePositions(updates)

      expect(result).toBe(true)
    })

    it('应该处理部分更新失败', async () => {
      // 第一次调用成功，第二次失败
      setTableResponses('tasks', {
        update: [
          { data: { id: 'task_001' }, error: null },
          { data: null, error: new Error('Update failed') },
        ],
      })

      const updates = [
        { id: 'task_001', position: 0 },
        { id: 'task_002', position: 1 },
      ]

      await expect(
        taskService.batchUpdatePositions(updates)
      ).rejects.toThrow('Failed to update some task positions')
    })

    it('应该处理空数组输入', async () => {
      const result = await taskService.batchUpdatePositions([])

      // 空数组应该正常返回，不抛错
      expect(result).toBe(true)
    })
  })

  describe('deleteTask()', () => {
    it('应该成功删除任务', async () => {
      setTableResponses('tasks', {
        delete: { data: null, error: null },
      })

      const result = await taskService.deleteTask('task_002')

      expect(result).toBe(true)
    })

    it('应该处理数据库删除错误', async () => {
      setTableResponses('tasks', {
        delete: { data: null, error: new Error('Delete failed') },
      })

      await expect(
        taskService.deleteTask('task_002')
      ).rejects.toThrow()
    })
  })

  describe('getKanbanData()', () => {
    it('应该返回按状态分组的任务（包含所有状态列）', async () => {
      setTableResponses('tasks', {
        select: { data: allTasks, error: null },
      })

      const result = await taskService.getKanbanData('proj_001')

      expect(result).toHaveProperty('planning')
      expect(result).toHaveProperty('todo')
      expect(result).toHaveProperty('in_progress')
      expect(result).toHaveProperty('done')
      expect(result).toHaveProperty('blocked')
      expect(result).toHaveProperty('pending')
      
      expect(result.planning).toHaveLength(1)
      expect(result.todo).toHaveLength(1)
      expect(result.in_progress).toHaveLength(1)
      expect(result.done).toHaveLength(1)
      expect(result.blocked).toHaveLength(1)
      expect(result.pending).toHaveLength(1)
    })

    it('应该正确归类任务到对应状态', async () => {
      setTableResponses('tasks', {
        select: { data: allTasks, error: null },
      })

      const result = await taskService.getKanbanData('proj_001')

      expect(result.planning[0].status).toBe('planning')
      expect(result.todo[0].status).toBe('todo')
      expect(result.in_progress[0].status).toBe('in_progress')
      expect(result.done[0].status).toBe('done')
    })

    it('应该处理空任务列表（返回空分组）', async () => {
      setTableResponses('tasks', {
        select: { data: [], error: null },
      })

      const result = await taskService.getKanbanData('proj_001')

      expect(result.planning).toEqual([])
      expect(result.todo).toEqual([])
      expect(result.in_progress).toEqual([])
      expect(result.done).toEqual([])
      expect(result.blocked).toEqual([])
      expect(result.pending).toEqual([])
    })

    it('应该处理数据库错误', async () => {
      setTableResponses('tasks', {
        select: { data: null, error: new Error('DB error') },
      })

      await expect(
        taskService.getKanbanData('proj_001')
      ).rejects.toThrow()
    })
  })

  describe('searchTasks()', () => {
    it('应该成功搜索任务（按名称模糊匹配）', async () => {
      const searchResults = [tasks.todo, tasks.inProgress]

      setTableResponses('tasks', {
        select: { data: searchResults, error: null },
      })

      const result = await taskService.searchTasks('proj_001', '设计')

      expect(result).toHaveLength(2)
    })

    it('应该处理空搜索结果', async () => {
      setTableResponses('tasks', {
        select: { data: [], error: null },
      })

      const result = await taskService.searchTasks('proj_001', '不存在的任务')

      expect(result).toEqual([])
    })

    it('应该处理数据库错误', async () => {
      setTableResponses('tasks', {
        select: { data: null, error: new Error('DB error') },
      })

      await expect(
        taskService.searchTasks('proj_001', '搜索词')
      ).rejects.toThrow()
    })
  })

  describe('getTaskStats()', () => {
    it('应该正确计算任务统计信息', async () => {
      setTableResponses('tasks', {
        select: { data: allTasks, error: null },
      })

      const result = await taskService.getTaskStats('proj_001')

      expect(result.total).toBe(6)
      expect(result.byStatus).toEqual({
        planning: 1,
        todo: 1,
        in_progress: 1,
        done: 1,
        blocked: 1,
        pending: 1,
      })
      expect(result.byPriority).toEqual({
        low: 1,
        medium: 2,
        high: 2,
        urgent: 1,
      })
      // 完成率 = done / total = 1/6 * 100 ≈ 16.67
      expect(result.completionRate).toBeCloseTo(16.67, 2)
    })

    it('应该处理空任务列表（返回 0 统计）', async () => {
      setTableResponses('tasks', {
        select: { data: [], error: null },
      })

      const result = await taskService.getTaskStats('proj_001')

      expect(result.total).toBe(0)
      expect(result.byStatus).toEqual({})
      expect(result.byPriority).toEqual({})
      expect(result.completionRate).toBe(0)
    })

    it('应该处理数据库错误', async () => {
      setTableResponses('tasks', {
        select: { data: null, error: new Error('DB error') },
      })

      await expect(
        taskService.getTaskStats('proj_001')
      ).rejects.toThrow()
    })
  })
})
