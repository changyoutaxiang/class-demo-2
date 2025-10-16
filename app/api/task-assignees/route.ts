/**
 * Task Assignees API Routes
 * 任务责任人 CRUD 操作
 */

import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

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
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // 获取查询参数
    const searchParams = req.nextUrl.searchParams
    const taskId = searchParams.get('task_id')

    if (!taskId) {
      return NextResponse.json(
        { error: 'task_id is required' },
        { status: 400 }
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
      .eq('task_id', taskId)
      .order('role')
      .order('assigned_at')

    if (error) {
      console.error('Error fetching task assignees:', error)
      return NextResponse.json(
        { error: 'Failed to fetch task assignees' },
        { status: 500 }
      )
    }

    return NextResponse.json({ assignees: data || [] })
  } catch (error) {
    console.error('Task assignees GET error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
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
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // 解析请求体
    const body = await req.json()
    const { task_id, user_id, role = 'assignee' } = body

    if (!task_id || !user_id) {
      return NextResponse.json(
        { error: 'task_id and user_id are required' },
        { status: 400 }
      )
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
      console.error('Error adding task assignee:', error)
      return NextResponse.json(
        { error: 'Failed to add task assignee' },
        { status: 500 }
      )
    }

    return NextResponse.json({ assignee: data }, { status: 201 })
  } catch (error) {
    console.error('Task assignees POST error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
