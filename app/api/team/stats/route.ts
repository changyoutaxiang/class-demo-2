import { logger } from '@/lib/utils/logger';
/**
 * Team Statistics API Endpoint
 * GET /api/team/stats
 *
 * Returns aggregated team-level statistics including member counts,
 * project counts, task stats, and workload distribution.
 *
 * @see docs/人员视角页面实施方案.md - API 设计
 */

import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient()

    // 1. Authenticate user
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // 2. Query member workload stats from view
    const { data: members, error: membersError } = await supabase
      .from('member_workload_stats')
      .select('*')

    if (membersError) {
      logger.error('[GET /api/team/stats] Members query error:', membersError)
      return NextResponse.json({ error: membersError.message }, { status: 400 })
    }

    // 3. Aggregate team statistics
    const totalMembers = members?.length || 0
    const activeMembers = members?.filter(m => m.status === 'active').length || 0
    const onLeaveMembers = members?.filter(m => m.status === 'on_leave').length || 0

    const totalProjects = members?.reduce((sum, m) => sum + (m.project_count || 0), 0) || 0
    const activeProjects = members?.reduce((sum, m) => sum + (m.active_project_count || 0), 0) || 0

    const totalTasks = members?.reduce((sum, m) => sum + (m.total_tasks || 0), 0) || 0
    const activeTasks = members?.reduce((sum, m) => sum + (m.active_tasks || 0), 0) || 0
    const completedTasks = members?.reduce((sum, m) => sum + (m.completed_tasks || 0), 0) || 0

    const weeklyHours = members?.reduce((sum, m) => sum + (m.week_hours || 0), 0) || 0
    const monthlyHours = members?.reduce((sum, m) => sum + (m.month_hours || 0), 0) || 0

    const avgCompletionRate = members && members.length > 0
      ? members.reduce((sum, m) => sum + (m.completion_rate || 0), 0) / members.length
      : 0

    // Workload distribution
    const workloadDistribution = {
      light: members?.filter(m => m.workload_level === 'light').length || 0,
      medium: members?.filter(m => m.workload_level === 'medium').length || 0,
      heavy: members?.filter(m => m.workload_level === 'heavy').length || 0,
    }

    // Department distribution
    const departmentMap = new Map<string, number>()
    members?.forEach(m => {
      const dept = m.department || 'Unassigned'
      departmentMap.set(dept, (departmentMap.get(dept) || 0) + 1)
    })
    const departments = Array.from(departmentMap.entries()).map(([name, count]) => ({ name, count }))

    // 4. Get top performers (by completion rate)
    const topPerformers = members
      ?.filter(m => m.total_tasks > 0)
      ?.sort((a, b) => (b.completion_rate || 0) - (a.completion_rate || 0))
      ?.slice(0, 5)
      ?.map(m => ({
        id: m.id,
        name: m.name,
        avatar: m.avatar,
        completionRate: m.completion_rate,
        completedTasks: m.completed_tasks,
        totalTasks: m.total_tasks,
      })) || []

    // 5. Return response
    return NextResponse.json({
      data: {
        totalMembers,
        activeMembers,
        onLeaveMembers,
        totalProjects,
        activeProjects,
        totalTasks,
        activeTasks,
        completedTasks,
        weeklyHours: Math.round(weeklyHours * 10) / 10,
        monthlyHours: Math.round(monthlyHours * 10) / 10,
        avgCompletionRate: Math.round(avgCompletionRate * 10) / 10,
        workloadDistribution,
        departments,
        topPerformers,
      },
    })
  } catch (error) {
    logger.error('[GET /api/team/stats] Error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
