import { logger } from '@/lib/utils/logger';
/**
 * Task Assignees API Routes
 * 任务责任人 CRUD 操作
 */

import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { createAPIError, handleAPIError } from '@/lib/errors/api-errors'

// ============================================================================
// GET - 获取任务的所有责任人
// ============================================================================
export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient()

    // 获取当前用户
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      throw createAPIError.unauthorized('请先登录')
    }

    // 获取查询参数
    const searchParams = req.nextUrl.searchParams
    const taskId = searchParams.get('task_id')

    if (!taskId) {
      throw createAPIError.missingField('task_id')
    }

    // 一次查询获取任务的project_id和created_by(优化:减少1次数据库查询)
    const { data: taskData, error: taskError } = await supabase
      .from('tasks')
      .select('project_id, created_by')
      .eq('id', taskId)
      .maybeSingle()

    if (taskError) {
      throw createAPIError.database('查询任务失败', { error: taskError.message })
    }

    if (!taskData) {
      throw createAPIError.notFound('task', taskId)
    }

    // 检查用户是否是项目成员
    const { data: memberData } = await supabase
      .from('project_members')
      .select('user_id')
      .eq('project_id', taskData.project_id)
      .eq('user_id', user.id)
      .maybeSingle()

    if (!memberData) {
      throw createAPIError.forbidden(
        '您不是该项目成员,无法访问任务责任人信息'
      )
    }

    // 查询任务责任人
    const { data, error } = await supabase
      .from('task_assignees')
      .select(
        `
        id,
        task_id,
        user_id,
        role,
        assigned_at,
        created_at,
        user:user_id (
          id,
          name,
          email,
          avatar,
          department,
          position
        )
      `
      )
      .eq('task_id', taskId)
      .order('role')
      .order('assigned_at')

    if (error) {
      logger.error('Error fetching task assignees:', error)
      throw createAPIError.database('获取责任人列表失败', { error: error.message })
    }

    return NextResponse.json({
      success: true,
      assignees: data || []
    })
  } catch (error) {
    return handleAPIError(error)
  }
}

// ============================================================================
// POST - 添加任务责任人
// ============================================================================
export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()

    // 获取当前用户
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      throw createAPIError.unauthorized('请先登录')
    }

    // 解析请求体
    const body = await req.json()
    const { task_id, user_id, role = 'assignee' } = body

    // 验证必填字段
    if (!task_id) {
      throw createAPIError.missingField('task_id')
    }
    if (!user_id) {
      throw createAPIError.missingField('user_id')
    }

    // 验证角色值
    const validRoles = ['assignee', 'reviewer', 'observer']
    if (!validRoles.includes(role)) {
      throw createAPIError.invalidInput('role', `必须是 ${validRoles.join(', ')} 之一`)
    }

    // 验证用户是否有权限访问该任务
    const { data: taskData, error: taskError } = await supabase
      .from('tasks')
      .select('project_id')
      .eq('id', task_id)
      .maybeSingle()

    if (taskError) {
      throw createAPIError.database('查询任务失败', { error: taskError.message })
    }

    if (!taskData) {
      throw createAPIError.notFound('task', task_id)
    }

    // 检查当前用户是否是项目成员
    const { data: memberData } = await supabase
      .from('project_members')
      .select('user_id')
      .eq('project_id', taskData.project_id)
      .eq('user_id', user.id)
      .maybeSingle()

    if (!memberData) {
      throw createAPIError.forbidden('您没有权限管理该任务的责任人')
    }

    // 验证要添加的用户是否也是项目成员
    const { data: targetMemberData } = await supabase
      .from('project_members')
      .select('user_id')
      .eq('project_id', taskData.project_id)
      .eq('user_id', user_id)
      .maybeSingle()

    if (!targetMemberData) {
      throw createAPIError.invalidInput('user_id', '该用户不是项目成员')
    }

    // 检查是否已存在
    const { data: existing } = await supabase
      .from('task_assignees')
      .select('id')
      .eq('task_id', task_id)
      .eq('user_id', user_id)
      .maybeSingle()

    if (existing) {
      throw createAPIError.duplicate('该用户已被分配到此任务')
    }

    // 插入任务责任人
    const { data, error } = await supabase
      .from('task_assignees')
      .insert({
        task_id,
        user_id,
        role,
        assigned_by: user.id,
      })
      .select(
        `
        id,
        task_id,
        user_id,
        role,
        assigned_at,
        created_at,
        user:user_id (
          id,
          name,
          email,
          avatar,
          department,
          position
        )
      `
      )
      .single()

    if (error) {
      logger.error('Error adding task assignee:', error)
      throw createAPIError.database('添加责任人失败', { error: error.message })
    }

    return NextResponse.json({
      success: true,
      assignee: data
    }, { status: 201 })
  } catch (error) {
    return handleAPIError(error)
  }
}
