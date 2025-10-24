import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';

import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { riskQuerySchema } from '@/lib/validations/stats'
import { z } from 'zod'

/**
 * GET /api/stats/risks
 * 获取风险项目统计数据
 *
 * Query Parameters:
 * - category: UUID[] - 项目组ID数组 (可选)
 * - status: string[] - 项目状态数组 (可选)
 * - from: string - 开始日期 (YYYY-MM-DD, 可选)
 * - to: string - 结束日期 (YYYY-MM-DD, 可选)
 * - min_level: string - 最小风险等级 (low/medium/high/critical, 默认medium)
 */
export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient()

    // 1. 验证用户身份
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (!user || authError) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // 2. 解析并验证查询参数
    const searchParams = req.nextUrl.searchParams
    const categoryIds = searchParams.getAll('category')
    const statuses = searchParams.getAll('status')
    const fromDate = searchParams.get('from')
    const toDate = searchParams.get('to')
    const minLevel = searchParams.get('min_level') || 'medium'

    // 3. 使用 Zod 验证参数
    let validatedParams
    try {
      validatedParams = riskQuerySchema.parse({
        category: categoryIds.length > 0 ? categoryIds : undefined,
        min_level: minLevel as 'low' | 'medium' | 'high' | 'critical',
      })
    } catch (err) {
      if (err instanceof z.ZodError) {
        return NextResponse.json(
          {
            success: false,
            error: 'Invalid query parameters',
            details: err.issues
          },
          { status: 400 }
        )
      }
      throw err
    }


    // 5. 直接查询项目数据（绕过有问题的视图）
    let query = supabase
      .from('projects')
      .select(`
        id,
        name,
        project_group_id,
        project_groups (
          name
        ),
        status,
        priority,
        progress_percentage,
        estimated_end_date,
        created_at,
        created_by
      `)
      .eq('created_by', user.id)

    // 应用项目组筛选
    if (validatedParams.category && validatedParams.category.length > 0) {
      query = query.in('project_group_id', validatedParams.category)
    }

    // 应用状态筛选（如果未指定，默认只查询 planning 和 in_progress）
    if (statuses.length > 0) {
      query = query.in('status', statuses)
    } else {
      query = query.in('status', ['planning', 'in_progress'])
    }

    // 时间范围过滤
    if (fromDate) {
      query = query.gte('created_at', fromDate)
    }

    if (toDate) {
      const endOfDay = new Date(toDate)
      endOfDay.setHours(23, 59, 59, 999)
      query = query.lte('created_at', endOfDay.toISOString())
    }

    const { data: projects, error: projectsError } = await query

    if (projectsError) {
      console.error('Projects query error:', projectsError)
      throw projectsError
    }

    // 6. 获取任务统计
    const projectIds = projects?.map(p => p.id) || []
    let taskStats: any[] = []

    if (projectIds.length > 0) {
      const { data: stats } = await supabase
        .from('v_task_stats')
        .select('*')
        .in('project_id', projectIds)

      taskStats = stats || []
    }

    // 7. 计算风险评分
    const riskData = projects?.map(project => {
      const taskStat = taskStats.find(ts => ts.project_id === project.id) || {}
      const overdue_tasks = taskStat.overdue_tasks || 0

      // 风险评分计算 (0-100)
      // 移除了 blocked_tasks，调整权重分配
      const risk_score = (
        (project.priority === 'urgent' ? 35 : project.priority === 'high' ? 25 : 15) + // 优先级权重增加
        (project.estimated_end_date && new Date(project.estimated_end_date) < new Date() && project.status !== 'completed' ? 30 : 0) + // 逾期权重增加
        (overdue_tasks > 2 ? 20 : overdue_tasks > 0 ? 15 : 0) + // 逾期任务权重增加
        (project.progress_percentage < 30 && project.status === 'in_progress' ? 15 : 0) // 低进度权重增加
      )

      // 风险等级
      const risk_level =
        risk_score >= 60 ? 'critical' :
        risk_score >= 40 ? 'high' :
        risk_score >= 20 ? 'medium' : 'low'

      return {
        id: project.id,
        name: project.name,
        project_group_id: project.project_group_id,
        project_group_name: (project.project_groups as any)?.name || '',
        status: project.status,
        priority: project.priority,
        progress: project.progress_percentage,
        estimated_end_date: project.estimated_end_date,
        overdue_tasks,
        completion_rate: taskStat.completion_rate || 0,
        risk_score,
        risk_level
      }
    }).filter(p => {
      // 根据 min_level 筛选
      const minScore = validatedParams.min_level === 'critical' ? 60 :
                       validatedParams.min_level === 'high' ? 40 :
                       validatedParams.min_level === 'medium' ? 20 : 0
      return p.risk_score >= minScore
    }).sort((a, b) => b.risk_score - a.risk_score) || []

    // 8. 统计风险等级分布
    const distribution = {
      critical: riskData.filter((p: any) => p.risk_level === 'critical').length,
      high: riskData.filter((p: any) => p.risk_level === 'high').length,
      medium: riskData.filter((p: any) => p.risk_level === 'medium').length,
      low: riskData.filter((p: any) => p.risk_level === 'low').length
    }

    // 8. 返回风险统计数据
    return NextResponse.json({
      success: true,
      data: riskData,
      distribution,
      filters: {
        categoryIds,
        statuses: statuses.length > 0 ? statuses : ['planning', 'in_progress'],
        fromDate: fromDate || null,
        toDate: toDate || null,
        minLevel
      }
    })

  } catch (error) {
    console.error('API /stats/risks error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to fetch risk statistics',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
