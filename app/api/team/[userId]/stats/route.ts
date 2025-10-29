import { logger } from '@/lib/utils/logger';
/**
 * Member Detail Statistics API Endpoint
 * GET /api/team/[userId]/stats
 *
 * Returns detailed statistics for a specific team member including:
 * - Overview stats (projects, tasks, hours)
 * - Workload analysis
 * - Efficiency metrics
 *
 * @see docs/人员视角页面实施方案.md - API 设计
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

    // 2. Get userId from params (Next.js 15 requires await)
    const { userId } = await context.params
    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
    }

    // 3. Query member stats from view
    const { data: memberStats, error: statsError } = await supabase
      .from('member_workload_stats')
      .select('*')
      .eq('id', userId)
      .single()

    if (statsError) {
      if (statsError.code === 'PGRST116') {
        return NextResponse.json({ error: 'Member not found' }, { status: 404 })
      }
      logger.error('[GET /api/team/[userId]/stats] Stats query error:', statsError)
      return NextResponse.json({ error: statsError.message }, { status: 400 })
    }

    // 4. Get basic user info (including skills and other fields not in view)
    const { data: userInfo, error: userError } = await supabase
      .from('users')
      .select('id, name, email, avatar, department, position, status, role, skills, hourly_rate, max_weekly_hours, created_at')
      .eq('id', userId)
      .single()

    if (userError) {
      logger.error('[GET /api/team/[userId]/stats] User query error:', userError)
      // Continue with memberStats even if userInfo fails
    }

    // 5. Combine data
    const overview = {
      projectCount: memberStats.project_count || 0,
      activeProjects: memberStats.active_project_count || 0,
      totalTasks: memberStats.total_tasks || 0,
      activeTasks: memberStats.active_tasks || 0,
      completedTasks: memberStats.completed_tasks || 0,
      blockedTasks: memberStats.blocked_tasks || 0,
      overdueTasks: memberStats.overdue_tasks || 0,
      totalHours: Math.round((memberStats.total_hours || 0) * 10) / 10,
      weekHours: Math.round((memberStats.week_hours || 0) * 10) / 10,
      monthHours: Math.round((memberStats.month_hours || 0) * 10) / 10,
      completionRate: memberStats.completion_rate || 0,
      workloadLevel: memberStats.workload_level || 'light',
    }

    const memberInfo = {
      id: memberStats.id,
      name: memberStats.name,
      email: memberStats.email,
      avatar: memberStats.avatar,
      department: memberStats.department,
      position: memberStats.position,
      status: memberStats.status,
      role: userInfo?.role || 'member',
      skills: userInfo?.skills || [],
      hourlyRate: userInfo?.hourly_rate || 0,
      maxWeeklyHours: userInfo?.max_weekly_hours || 40,
      joinedAt: userInfo?.created_at || null,
    }

    // 6. Return response
    return NextResponse.json({
      data: {
        member: memberInfo,
        overview,
      },
    })
  } catch (error) {
    logger.error('[GET /api/team/[userId]/stats] Error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
