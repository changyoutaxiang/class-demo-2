/**
 * Projects 服务单元测试
 * 
 * 测试覆盖：
 * - getProjectGroups
 * - getProjects (包含进度计算和预算汇总)
 * - createProject
 * - updateProject (包含字段映射)
 * - deleteProject
 * - getProject
 * - toggleFeaturedProject (6个上限)
 * - getFeaturedProjects
 * - toggleArchiveProject
 * - getArchivedProjects
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  getProjectGroups,
  getProjects,
  createProject,
  updateProject,
  deleteProject,
  getProject,
  toggleFeaturedProject,
  getFeaturedProjects,
  toggleArchiveProject,
  getArchivedProjects,
} from './projects'
import { resetSupabaseMock, setTableResponses, setMockAuthUser } from '../../tests/test-utils/supabaseMock'
import { projectGroups } from '../../tests/fixtures/projectGroups'
import { projects, activeProjects, featuredProjects, archivedProjects } from '../../tests/fixtures/projects'
import { testUser } from '../../tests/fixtures/users'

// Mock Supabase client
vi.mock('@/lib/supabase/client', async () => {
  const { supabaseMock } = await import('../../tests/test-utils/supabaseMock')
  return { supabase: supabaseMock }
})

describe('Projects Service', () => {
  beforeEach(() => {
    resetSupabaseMock()
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('getProjectGroups()', () => {
    it('应该成功获取项目组列表', async () => {
      setTableResponses('project_groups', {
        select: { data: projectGroups, error: null },
      })

      const result = await getProjectGroups()

      expect(result).toEqual(projectGroups)
      expect(result).toHaveLength(3)
    })

    it('应该处理空数据', async () => {
      setTableResponses('project_groups', {
        select: { data: [], error: null },
      })

      const result = await getProjectGroups()

      expect(result).toEqual([])
    })

    it('应该处理数据库错误并返回空数组', async () => {
      setTableResponses('project_groups', {
        select: { data: null, error: new Error('DB error') },
      })

      const result = await getProjectGroups()

      expect(result).toEqual([])
    })
  })

  describe('getProjects()', () => {
    it('应该成功获取项目列表（带任务和预算）', async () => {
      setTableResponses('projects', {
        select: { data: activeProjects, error: null },
      })

      const result = await getProjects()

      expect(result).toHaveLength(5)
      expect(result.every((p: any) => p.is_archived === false)).toBe(true)
    })

    it('应该正确计算项目进度（排除 planning 和 pending）', async () => {
      // project1 有 6 个任务：planning, todo, in_progress, done, blocked, pending
      // 活动任务（排除 planning 和 pending）：todo, in_progress, done, blocked = 4个
      // 完成任务：done = 1个
      // 进度 = 1/4 * 100 = 25%
      setTableResponses('projects', {
        select: { data: [projects.project1], error: null },
      })

      const result = await getProjects()

      expect(result).toHaveLength(1)
      expect(result[0].progress).toBe(25)
      expect(result[0].active_task_count).toBe(4)
      expect(result[0].completed_tasks).toBe(1)
    })

    it('应该处理空任务列表的项目', async () => {
      setTableResponses('projects', {
        select: { data: [projects.project5Featured], error: null },
      })

      const result = await getProjects()

      expect(result).toHaveLength(1)
      expect(result[0].progress).toBe(0)
      expect(result[0].task_count).toBe(0)
    })

    it('应该正确映射预算信息', async () => {
      setTableResponses('projects', {
        select: { data: [projects.project1], error: null },
      })

      const result = await getProjects()

      expect(result[0].total_budget).toBe(10000)
      expect(result[0].actual_cost).toBe(3200)
    })

    it('应该处理数据库错误并返回空数组', async () => {
      setTableResponses('projects', {
        select: { data: null, error: new Error('DB error') },
      })

      const result = await getProjects()

      expect(result).toEqual([])
    })
  })

  describe('createProject()', () => {
    it('应该成功创建项目（包含所有字段）', async () => {
      const newProject = {
        id: 'proj_new',
        name: '新项目',
        description: '项目描述',
        project_group_id: 'pg_001',
        status: 'planning',
        priority: 'high',
        start_date: '2024-01-01',
        estimated_end_date: '2024-12-31',
        owner: 'u_test_001',
        user_id: 'u_test_001',
        created_by: 'u_test_001',
      }

      setMockAuthUser(testUser)
      setTableResponses('projects', {
        insert: { data: newProject, error: null },
      })

      const result = await createProject({
        name: '新项目',
        description: '项目描述',
        group_id: 'pg_001',
        status: 'planning',
        priority: 'high',
        start_date: '2024-01-01',
        end_date: '2024-12-31',
        owner: 'u_test_001',
      })

      expect(result).toEqual(newProject)
      expect(result.user_id).toBe('u_test_001')
      expect(result.created_by).toBe('u_test_001')
    })

    it('应该同时创建预算记录', async () => {
      const newProject = {
        id: 'proj_new',
        name: '新项目',
        project_group_id: 'pg_001',
        user_id: 'u_test_001',
      }

      setMockAuthUser(testUser)
      setTableResponses('projects', {
        insert: { data: newProject, error: null },
      })
      setTableResponses('project_budgets', {
        insert: { data: { id: 'budget_new', project_id: 'proj_new' }, error: null },
      })

      const result = await createProject({
        name: '新项目',
        group_id: 'pg_001',
        status: 'planning',
        priority: 'medium',
        budget: '10000',
      })

      expect(result).toBeDefined()
    })

    it('应该在用户未登录时抛出错误', async () => {
      setMockAuthUser(null)

      await expect(
        createProject({
          name: '新项目',
          group_id: 'pg_001',
          status: 'planning',
          priority: 'medium',
        })
      ).rejects.toThrow('用户未登录')
    })

    it('应该处理数据库插入错误', async () => {
      setMockAuthUser(testUser)
      setTableResponses('projects', {
        insert: { data: null, error: new Error('Insert failed') },
      })

      await expect(
        createProject({
          name: '新项目',
          group_id: 'pg_001',
          status: 'planning',
          priority: 'medium',
        })
      ).rejects.toThrow()
    })
  })

  describe('updateProject()', () => {
    it('应该成功更新项目基本信息', async () => {
      const updatedProject = {
        ...projects.project1,
        name: '更新后的名称',
      }

      setTableResponses('projects', {
        update: { data: updatedProject, error: null },
        select: { data: [{ id: 'proj_001' }], error: null },
      })

      const result = await updateProject('proj_001', {
        name: '更新后的名称',
      })

      expect(result.name).toBe('更新后的名称')
    })

    it('应该正确映射字段名（group_id -> project_group_id）', async () => {
      const updatedProject = {
        ...projects.project1,
        project_group_id: 'pg_002',
      }

      setTableResponses('projects', {
        update: { data: updatedProject, error: null },
        select: { data: [updatedProject], error: null },
      })

      const result = await updateProject('proj_001', {
        group_id: 'pg_002',
      })

      expect(result.project_group_id).toBe('pg_002')
    })

    it('应该正确映射字段名（end_date -> estimated_end_date）', async () => {
      const updatedProject = {
        ...projects.project1,
        estimated_end_date: '2024-12-31',
      }

      setTableResponses('projects', {
        update: { data: updatedProject, error: null },
        select: { data: [updatedProject], error: null },
      })

      const result = await updateProject('proj_001', {
        end_date: '2024-12-31',
      })

      expect(result.estimated_end_date).toBe('2024-12-31')
    })

    it('应该更新预算信息（存在预算记录）', async () => {
      setTableResponses('projects', {
        update: { data: projects.project1, error: null },
        select: { data: [projects.project1], error: null },
      })
      setTableResponses('project_budgets', {
        select: [
          { data: { id: 'budget_001' }, error: null },
          { data: { id: 'budget_001' }, error: null },
        ],
        update: { data: { id: 'budget_001', total_budget: 20000 }, error: null },
      })

      const result = await updateProject('proj_001', {
        budget: 20000,
      })

      expect(result).toBeDefined()
    })

    it('应该处理无效的 updates 参数', async () => {
      await expect(
        updateProject('proj_001', null as any)
      ).rejects.toThrow('Invalid updates object')
    })

    it('应该处理数据库更新错误', async () => {
      setTableResponses('projects', {
        update: { data: null, error: new Error('Update failed') },
      })

      await expect(
        updateProject('proj_001', { name: '新名称' })
      ).rejects.toThrow()
    })
  })

  describe('deleteProject()', () => {
    it('应该成功删除项目', async () => {
      setTableResponses('projects', {
        delete: { data: null, error: null },
      })

      const result = await deleteProject('proj_001')

      expect(result).toBe(true)
    })

    it('应该处理数据库删除错误', async () => {
      setTableResponses('projects', {
        delete: { data: null, error: new Error('Delete failed') },
      })

      await expect(deleteProject('proj_001')).rejects.toThrow()
    })
  })

  describe('getProject()', () => {
    it('应该成功获取项目详情（含任务、预算）', async () => {
      setTableResponses('projects', {
        single: { data: projects.project1, error: null },
      })

      const result = await getProject('proj_001')

      expect(result).toBeDefined()
      expect(result?.id).toBe('proj_001')
      expect(result?.total_budget).toBe(10000)
      expect(result?.actual_cost).toBe(3200)
    })

    it('应该能获取已归档的项目', async () => {
      setTableResponses('projects', {
        single: { data: projects.project3Archived, error: null },
      })

      const result = await getProject('proj_003')

      expect(result).toBeDefined()
      expect(result?.is_archived).toBe(true)
    })

    it('应该在项目不存在时返回 null', async () => {
      setTableResponses('projects', {
        single: { data: null, error: { code: 'PGRST116' } },
      })

      const result = await getProject('non_existent')

      expect(result).toBeNull()
    })
  })

  describe('toggleFeaturedProject()', () => {
    it('应该成功标记为重点项目（数量 < 6）', async () => {
      setTableResponses('projects', {
        select: [
          { data: featuredProjects.slice(0, 3), error: null }, // 当前有3个
          { data: featuredProjects.slice(0, 3), error: null },
        ],
        update: { data: { ...projects.project2, is_featured: true }, error: null },
      })

      const result = await toggleFeaturedProject('proj_002', true)

      expect(result.is_featured).toBe(true)
    })

    it('应该成功取消重点项目', async () => {
      setTableResponses('projects', {
        update: { data: { ...projects.project1, is_featured: false }, error: null },
      })

      const result = await toggleFeaturedProject('proj_001', false)

      expect(result.is_featured).toBe(false)
    })

    it('应该在超过 6 个限制时抛出错误', async () => {
      // 构造6个已有的重点项目
      const sixProjects = [
        projects.project1,
        projects.project4Featured,
        projects.project5Featured,
        projects.project6Featured,
        { ...projects.project2, id: 'proj_007', is_featured: true },
        { ...projects.project2, id: 'proj_008', is_featured: true },
      ]

      setTableResponses('projects', {
        select: [
          { data: sixProjects, error: null },
          { data: sixProjects, error: null },
        ],
      })

      await expect(
        toggleFeaturedProject('proj_009', true)
      ).rejects.toThrow('最多只能标记6个重点项目')
    })

    it('应该处理查询重点项目数量错误', async () => {
      setTableResponses('projects', {
        select: [
          { data: null, error: new Error('Query failed') },
          { data: null, error: new Error('Query failed') },
        ],
      })

      await expect(
        toggleFeaturedProject('proj_001', true)
      ).rejects.toThrow()
    })
  })

  describe('getFeaturedProjects()', () => {
    it('应该成功获取重点项目（最多6个，未归档）', async () => {
      setTableResponses('projects', {
        select: { data: featuredProjects, error: null },
      })

      const result = await getFeaturedProjects()

      expect(result).toHaveLength(4)
      expect(result.every((p: any) => p.is_featured === true)).toBe(true)
      expect(result.every((p: any) => p.is_archived === false)).toBe(true)
    })

    it('应该正确计算每个项目的进度', async () => {
      setTableResponses('projects', {
        select: { data: [projects.project1], error: null },
      })

      const result = await getFeaturedProjects()

      expect(result[0].progress).toBeDefined()
      expect(result[0].task_count).toBeDefined()
    })

    it('应该处理数据库错误并返回空数组', async () => {
      setTableResponses('projects', {
        select: { data: null, error: new Error('DB error') },
      })

      const result = await getFeaturedProjects()

      expect(result).toEqual([])
    })
  })

  describe('toggleArchiveProject()', () => {
    it('应该成功归档项目', async () => {
      setTableResponses('projects', {
        update: { data: { ...projects.project1, is_archived: true }, error: null },
      })

      const result = await toggleArchiveProject('proj_001', true)

      expect(result.is_archived).toBe(true)
    })

    it('应该成功取消归档', async () => {
      setTableResponses('projects', {
        update: { data: { ...projects.project3Archived, is_archived: false }, error: null },
      })

      const result = await toggleArchiveProject('proj_003', false)

      expect(result.is_archived).toBe(false)
    })

    it('应该处理数据库更新错误', async () => {
      setTableResponses('projects', {
        update: { data: null, error: new Error('Update failed') },
      })

      await expect(
        toggleArchiveProject('proj_001', true)
      ).rejects.toThrow()
    })
  })

  describe('getArchivedProjects()', () => {
    it('应该只返回已归档的项目', async () => {
      setTableResponses('projects', {
        select: { data: archivedProjects, error: null },
      })

      const result = await getArchivedProjects()

      expect(result).toHaveLength(1)
      expect(result.every((p: any) => p.is_archived === true)).toBe(true)
    })

    it('应该正确计算已归档项目的进度和预算', async () => {
      setTableResponses('projects', {
        select: { data: archivedProjects, error: null },
      })

      const result = await getArchivedProjects()

      expect(result[0].progress).toBeDefined()
      expect(result[0].total_budget).toBe(50000)
    })

    it('应该处理数据库错误并返回空数组', async () => {
      setTableResponses('projects', {
        select: { data: null, error: new Error('DB error') },
      })

      const result = await getArchivedProjects()

      expect(result).toEqual([])
    })
  })
})
