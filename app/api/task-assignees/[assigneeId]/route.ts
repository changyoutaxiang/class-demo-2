/**
 * Task Assignee Single Resource API Routes
 * 单个任务责任人的更新和删除操作
 */

import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

// ============================================================================
// PATCH - 更新任务责任人角色
// ============================================================================
export async function PATCH(
  req: NextRequest,
  { params }: { params: { assigneeId: string } }
) {
  try {
    const supabase = await createClient()

    // 获取当前用户
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { assigneeId } = params

    // 解析请求体
    const body = await req.json()
    const { role } = body

    if (!role) {
      return NextResponse.json({ error: 'role is required' }, { status: 400 })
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
      console.error('Error updating task assignee:', error)
      return NextResponse.json(
        { error: 'Failed to update task assignee' },
        { status: 500 }
      )
    }

    return NextResponse.json({ assignee: data })
  } catch (error) {
    console.error('Task assignee PATCH error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// ============================================================================
// DELETE - 移除任务责任人
// ============================================================================
export async function DELETE(
  req: NextRequest,
  { params }: { params: { assigneeId: string } }
) {
  try {
    const supabase = await createClient()

    // 获取当前用户
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { assigneeId } = params

    // 删除责任人
    const { error } = await supabase
      .from('task_assignees')
      .delete()
      .eq('id', assigneeId)

    if (error) {
      console.error('Error deleting task assignee:', error)
      return NextResponse.json(
        { error: 'Failed to delete task assignee' },
        { status: 500 }
      )
    }

    return NextResponse.json({ success: true }, { status: 200 })
  } catch (error) {
    console.error('Task assignee DELETE error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
