import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';

import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

/**
 * GET /api/stats/projects
 * 获取项目明细列表(用于统计视图的详细表格)
 *
 * Query Parameters:
 * - category: UUID[] - 项目组ID数组 (可选)
 * - status: string[] - 项目状态数组 (可选)
 * - from: string - 开始日期 (YYYY-MM-DD, 可选)
 * - to: string - 结束日期 (YYYY-MM-DD, 可选)
 * - sort_by: string - 排序字段 (name/progress/risk_score/created_at, 默认created_at)
 * - sort_order: string - 排序方向 (asc/desc, 默认desc)
 * - limit: number - 返回数量限制 (默认50)
 * - offset: number - 分页偏移量 (默认0)
 */
export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient()

    // 1. 验证用户身份
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (!user || authError) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // 2. 解析查询参数
    const searchParams = req.nextUrl.searchParams
    const categoryIds = searchParams.getAll('category')
    const statuses = searchParams.getAll('status')
    const fromDate = searchParams.get('from')
    const toDate = searchParams.get('to')
    const sortBy = searchParams.get('sort_by') || 'created_at'
    const sortOrder = searchParams.get('sort_order') || 'desc'
    const limit = parseInt(searchParams.get('limit') || '50')
    const offset = parseInt(searchParams.get('offset') || '0')

    // 3. 构建查询
    let query = supabase
      .from('projects')
      .select(`
        id,
        name,
        description,
        status,
        priority,
        progress_percentage,
        start_date,
        estimated_end_date,
        actual_end_date,
        created_at,
        updated_at,
        project_group_id,
        project_groups (
          id,
          name
        )
      `)

    // 4. 应用筛选条件
    if (categoryIds.length > 0) {
      query = query.in('project_group_id', categoryIds)
    }

    if (statuses.length > 0) {
      query = query.in('status', statuses)
    }

    // 时间范围过滤 (基于 created_at 字段)
    if (fromDate) {
      query = query.gte('created_at', fromDate)
    }

    if (toDate) {
      // 将结束日期设为当天的 23:59:59
      const endOfDay = new Date(toDate)
      endOfDay.setHours(23, 59, 59, 999)
      query = query.lte('created_at', endOfDay.toISOString())
    }

    // 5. 应用排序
    const validSortFields = ['name', 'progress_percentage', 'created_at', 'updated_at']
    if (validSortFields.includes(sortBy)) {
      query = query.order(sortBy, { ascending: sortOrder === 'asc' })
    }

    // 6. 应用分页
    query = query.range(offset, offset + limit - 1)

    // 7. 执行查询
    const { data: projects, error, count } = await query

    if (error) {
      console.error('Projects query error:', error)
      throw error
    }

    // 8. 获取每个项目的任务统计
    const projectIds = projects?.map(p => p.id) || []
    let taskStats: any[] = []

    if (projectIds.length > 0) {
      const { data: stats } = await supabase
        .from('v_task_stats')
        .select('*')
        .in('project_id', projectIds)

      taskStats = stats || []
    }

    // 9. 获取风险信息
    let riskProjects: any[] = []
    if (projectIds.length > 0) {
      const { data: risks } = await supabase
        .from('v_risk_projects')
        .select('id, risk_score, risk_level')
        .in('id', projectIds)

      riskProjects = risks || []
    }

    // 10. 合并数据
    const enrichedProjects = projects?.map(project => {
      const taskStat = taskStats.find(ts => ts.project_id === project.id) || {}
      const riskInfo = riskProjects.find(r => r.id === project.id) || {}

      return {
        ...project,
        task_stats: {
          total_tasks: taskStat.total_tasks || 0,
          completed_tasks: taskStat.completed_tasks || 0,
          completion_rate: taskStat.completion_rate || 0,
          overdue_tasks: taskStat.overdue_tasks || 0
        },
        risk_info: {
          risk_score: riskInfo.risk_score || 0,
          risk_level: riskInfo.risk_level || 'low'
        }
      }
    })

    // 11. 返回项目列表
    return NextResponse.json({
      success: true,
      data: enrichedProjects || [],
      pagination: {
        limit,
        offset,
        total: count || enrichedProjects?.length || 0
      },
      filters: {
        categoryIds,
        statuses: statuses.length > 0 ? statuses : 'all',
        fromDate: fromDate || null,
        toDate: toDate || null,
        sortBy,
        sortOrder
      }
    })

  } catch (error) {
    console.error('API /stats/projects error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to fetch project statistics',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
