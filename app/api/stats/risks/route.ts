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

    // 4. 构建函数参数 (使用验证后的数据)
    const params: Record<string, any> = {
      p_user_id: user.id,
      p_min_risk_level: validatedParams.min_level
    }

    if (validatedParams.category && validatedParams.category.length > 0) {
      params.p_project_group_ids = validatedParams.category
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
        created_by
      `)
      .eq('created_by', user.id)
      .in('status', ['planning', 'in_progress'])

    // 应用项目组筛选
    if (validatedParams.category && validatedParams.category.length > 0) {
      query = query.in('project_group_id', validatedParams.category)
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
      const blocked_tasks = taskStat.blocked_tasks || 0
      const overdue_tasks = taskStat.overdue_tasks || 0

      // 风险评分计算 (0-100)
      const risk_score = (
        (project.priority === 'urgent' ? 30 : project.priority === 'high' ? 20 : 10) +
        (project.estimated_end_date && new Date(project.estimated_end_date) < new Date() && project.status !== 'completed' ? 25 : 0) +
        (blocked_tasks > 0 ? 20 : 0) +
        (overdue_tasks > 2 ? 15 : overdue_tasks > 0 ? 10 : 0) +
        (project.progress_percentage < 30 && project.status === 'in_progress' ? 10 : 0)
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
        blocked_tasks,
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
        minLevel
      }
    })

  } catch (error) {
    console.error('API /stats/risks error:', error)
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack')
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to fetch risk statistics',
        details: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined
      },
      { status: 500 }
    )
  }
}
