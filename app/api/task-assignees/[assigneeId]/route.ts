import { logger } from '@/lib/utils/logger';
/**
 * Task Assignee Single Resource API Routes
 * 单个任务责任人的更新和删除操作
 */

import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { createAPIError, handleAPIError } from '@/lib/errors/api-errors'

// ============================================================================
// PATCH - 更新任务责任人角色
// ============================================================================
export async function PATCH(
  req: NextRequest,
  props: { params: Promise<{ assigneeId: string }> }
) {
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

    const params = await props.params
    const { assigneeId } = params

    if (!assigneeId) {
      throw createAPIError.missingField('assigneeId')
    }

    // 解析请求体
    const body = await req.json()
    const { role } = body

    if (!role) {
      throw createAPIError.missingField('role')
    }

    // 验证角色值
    const validRoles = ['assignee', 'reviewer', 'observer']
    if (!validRoles.includes(role)) {
      throw createAPIError.invalidInput('role', `必须是 ${validRoles.join(', ')} 之一`)
    }

    // 检查责任人是否存在,并获取关联的任务和项目信息
    const { data: existing, error: fetchError } = await supabase
      .from('task_assignees')
      .select(`
        id,
        task_id,
        tasks!inner (
          id,
          project_id
        )
      `)
      .eq('id', assigneeId)
      .maybeSingle()

    if (fetchError) {
      throw createAPIError.database('查询责任人失败', { error: fetchError.message })
    }

    if (!existing) {
      throw createAPIError.notFound('resource', assigneeId)
    }

    // 检查用户是否是项目成员
    const projectId = (existing.tasks as any).project_id
    const { data: memberData } = await supabase
      .from('project_members')
      .select('user_id')
      .eq('project_id', projectId)
      .eq('user_id', user.id)
      .maybeSingle()

    if (!memberData) {
      throw createAPIError.forbidden('您没有权限管理该任务的责任人')
    }

    // 更新责任人角色
    const { data, error } = await supabase
      .from('task_assignees')
      .update({ role })
      .eq('id', assigneeId)
      .select(
        `
        id,
        task_id,
        user_id,
        role,
        assigned_at,
        created_at,
        user:users (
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
      logger.error('Error updating task assignee:', error)
      throw createAPIError.database('更新责任人角色失败', { error: error.message })
    }

    return NextResponse.json({
      success: true,
      assignee: data
    })
  } catch (error) {
    return handleAPIError(error)
  }
}

// ============================================================================
// DELETE - 移除任务责任人
// ============================================================================
export async function DELETE(
  req: NextRequest,
  props: { params: Promise<{ assigneeId: string }> }
) {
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

    const params = await props.params
    const { assigneeId } = params

    if (!assigneeId) {
      throw createAPIError.missingField('assigneeId')
    }

    // 检查责任人是否存在,并获取关联的任务和项目信息
    const { data: existing, error: fetchError } = await supabase
      .from('task_assignees')
      .select(`
        id,
        task_id,
        tasks!inner (
          id,
          project_id
        )
      `)
      .eq('id', assigneeId)
      .maybeSingle()

    if (fetchError) {
      throw createAPIError.database('查询责任人失败', { error: fetchError.message })
    }

    if (!existing) {
      throw createAPIError.notFound('resource', assigneeId)
    }

    // 检查用户是否是项目成员
    const projectId = (existing.tasks as any).project_id
    const { data: memberData } = await supabase
      .from('project_members')
      .select('user_id')
      .eq('project_id', projectId)
      .eq('user_id', user.id)
      .maybeSingle()

    if (!memberData) {
      throw createAPIError.forbidden('您没有权限管理该任务的责任人')
    }

    // 删除责任人
    const { error } = await supabase
      .from('task_assignees')
      .delete()
      .eq('id', assigneeId)

    if (error) {
      logger.error('Error deleting task assignee:', error)
      throw createAPIError.database('移除责任人失败', { error: error.message })
    }

    return NextResponse.json({
      success: true,
      message: '移除责任人成功'
    }, { status: 200 })
  } catch (error) {
    return handleAPIError(error)
  }
}
