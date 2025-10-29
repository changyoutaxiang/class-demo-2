import { logger } from '@/lib/utils/logger';
/**
 * Member Projects API Endpoint
 * GET /api/team/[userId]/projects
 *
 * Returns list of projects that the member is participating in.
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

    // 3. Query member's projects through project_members table
    const { data: projectMembers, error: membersError } = await supabase
      .from('project_members')
      .select(`
        role,
        joined_at,
        projects (
          id,
          name,
          status,
          priority,
          progress_percentage,
          start_date,
          estimated_end_date,
          created_at
        )
      `)
      .eq('user_id', userId)
      .order('joined_at', { ascending: false })

    if (membersError) {
      logger.error('[GET /api/team/[userId]/projects] Query error:', {
        userId,
        error: membersError,
        message: membersError.message,
        details: membersError.details,
        hint: membersError.hint,
        code: membersError.code,
      })
      return NextResponse.json({
        error: membersError.message,
        details: membersError.details,
        hint: membersError.hint,
      }, { status: 400 })
    }

    // 4. Transform data to include role information
    const projects = projectMembers?.map((pm: any) => ({
      ...pm.projects,
      memberRole: pm.role,
      joinedAt: pm.joined_at,
    })) || []

    // 5. Return response
    return NextResponse.json({
      data: projects,
      total: projects.length,
    })
  } catch (error) {
    logger.error('[GET /api/team/[userId]/projects] Error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
