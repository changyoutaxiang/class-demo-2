import { logger } from '@/lib/utils/logger';
/**
 * Team Members List API Endpoint
 * GET /api/team/members
 *
 * Returns paginated list of team members with filtering, sorting, and search capabilities.
 *
 * Query Parameters:
 * - search: string (search by name or email)
 * - department: string (filter by department)
 * - status: 'active' | 'on_leave' | 'inactive'
 * - workload: 'light' | 'medium' | 'heavy'
 * - sort: 'name' | 'workload' | 'completion_rate' | 'projects'
 * - order: 'asc' | 'desc'
 * - limit: number (default: 20)
 * - offset: number (default: 0)
 *
 * @see docs/人员视角页面实施方案.md - API 设计
 */

import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { teamMembersQuerySchema } from '@/lib/validations/api'

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient()

    // 1. Authenticate user
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // 2. Validate and parse query parameters
    const searchParams = req.nextUrl.searchParams
    const queryParams = {
      search: searchParams.get('search') || undefined,
      department: searchParams.get('department') || undefined,
      status: searchParams.get('status') || undefined,
      workload: searchParams.get('workload') || undefined,
      sort_field: searchParams.get('sort') || undefined,
      sort_order: searchParams.get('order') || undefined,
      page: searchParams.get('page') || undefined,
      limit: searchParams.get('limit') || undefined,
    }

    const validationResult = teamMembersQuerySchema.safeParse(queryParams)
    if (!validationResult.success) {
      return NextResponse.json(
        { error: 'Invalid query parameters', details: validationResult.error.format() },
        { status: 400 }
      )
    }

    const { search, department, status, workload, sort_field, sort_order, page, limit } = validationResult.data
    const offset = ((page || 1) - 1) * (limit || 20)

    // 3. Build query
    let query = supabase
      .from('member_workload_stats')
      .select('*', { count: 'exact' })

    // Apply filters
    if (search) {
      query = query.or(`name.ilike.%${search}%,email.ilike.%${search}%`)
    }
    if (department) {
      query = query.eq('department', department)
    }
    if (status) {
      query = query.eq('status', status)
    }
    if (workload) {
      query = query.eq('workload_level', workload)
    }

    // Apply sorting
    const sortColumn = sort_field === 'total_tasks' ? 'total_tasks' :
                       sort_field === 'completion_rate' ? 'completion_rate' :
                       sort_field === 'project_count' ? 'project_count' :
                       sort_field === 'department' ? 'department' : 'name'
    const ascending = sort_order === 'asc'
    query = query.order(sortColumn, { ascending })

    // Apply pagination
    query = query.range(offset, offset + (limit || 20) - 1)

    // 4. Execute query
    const { data: members, error: membersError, count } = await query

    if (membersError) {
      logger.error('[GET /api/team/members] Query error:', membersError)
      return NextResponse.json({ error: membersError.message }, { status: 400 })
    }

    // 5. Return response
    const actualLimit = limit || 20
    return NextResponse.json({
      data: members || [],
      pagination: {
        total: count || 0,
        limit: actualLimit,
        offset,
        hasMore: (count || 0) > offset + actualLimit,
      },
    })
  } catch (error) {
    logger.error('[GET /api/team/members] Error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
