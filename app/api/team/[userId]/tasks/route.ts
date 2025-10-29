import { logger } from '@/lib/utils/logger';
/**
 * Member Tasks API Endpoint
 * GET /api/team/[userId]/tasks
 *
 * Returns list of tasks assigned to the member.
 *
 * Query Parameters:
 * - status: Filter by task status (optional)
 * - limit: Number of tasks to return (default: 50)
 *
 * @see docs/团队视角MVP开发总结.md - Priority 3 Feature
 */

import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

interface RouteContext {
  params: Promise<{
    userId: string
  }>
}

export async function GET(
  req: NextRequest,
  context: RouteContext
) {
  try {
    const supabase = await createClient()

    // 1. Authenticate user
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // 2. Get userId from route params
    const { userId } = await context.params

    // 3. Parse query parameters
    const searchParams = req.nextUrl.searchParams
    const statusFilter = searchParams.get('status') || ''
    const limit = parseInt(searchParams.get('limit') || '50')

    // 4. Build query
    // Use due_date for primary ordering (most urgent first), then created_at
    let query = supabase
      .from('tasks')
      .select(`
        id,
        name,
        status,
        priority,
        due_date,
        estimated_hours,
        actual_hours,
        created_at,
        updated_at,
        projects (
          id,
          name
        )
      `)
      .eq('assigned_to', userId)
      .order('due_date', { ascending: true, nullsFirst: false })
      .limit(limit)

    // Apply status filter if provided
    if (statusFilter) {
      query = query.eq('status', statusFilter)
    }

    // 5. Execute query
    const { data: tasks, error: tasksError } = await query

    if (tasksError) {
      logger.error('[GET /api/team/[userId]/tasks] Query error:', {
        userId,
        statusFilter,
        error: tasksError,
        message: tasksError.message,
        details: tasksError.details,
        hint: tasksError.hint,
        code: tasksError.code,
      })
      return NextResponse.json({
        error: tasksError.message,
        details: tasksError.details,
        hint: tasksError.hint,
      }, { status: 400 })
    }

    // 6. Group tasks by status for easy filtering
    const tasksByStatus = {
      all: tasks || [],
      todo: tasks?.filter((t: any) => t.status === 'todo') || [],
      in_progress: tasks?.filter((t: any) => t.status === 'in_progress') || [],
      done: tasks?.filter((t: any) => t.status === 'done') || [],
      blocked: tasks?.filter((t: any) => t.status === 'blocked') || [],
    }

    // 7. Return response
    return NextResponse.json({
      data: tasks || [],
      total: tasks?.length || 0,
      byStatus: {
        todo: tasksByStatus.todo.length,
        in_progress: tasksByStatus.in_progress.length,
        done: tasksByStatus.done.length,
        blocked: tasksByStatus.blocked.length,
      },
    })
  } catch (error) {
    logger.error('[GET /api/team/[userId]/tasks] Error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
