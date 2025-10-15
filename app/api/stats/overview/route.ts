import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { statsQuerySchema } from '@/lib/validations/stats'
import { z } from 'zod'

/**
 * GET /api/stats/overview
 * 获取统计概览数据
 *
 * Query Parameters:
 * - category: UUID[] - 项目组ID数组 (可选)
 * - from: string - 开始日期 (YYYY-MM-DD, 可选, 默认30天前)
 * - to: string - 结束日期 (YYYY-MM-DD, 可选, 默认今天)
 * - status: string[] - 项目状态数组 (可选)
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
    const fromDate = searchParams.get('from') || undefined
    const toDate = searchParams.get('to') || undefined
    const statuses = searchParams.getAll('status')

    // 3. 使用 Zod 验证参数
    let validatedParams
    try {
      validatedParams = statsQuerySchema.parse({
        category: categoryIds.length > 0 ? categoryIds : undefined,
        from: fromDate,
        to: toDate,
        status: statuses.length > 0 ? statuses as Array<'planning' | 'in_progress' | 'completed' | 'archived'> : undefined,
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
      p_user_id: user.id // 传递用户ID用于权限检查
    }

    if (validatedParams.category && validatedParams.category.length > 0) {
      params.p_project_group_ids = validatedParams.category
    }

    if (validatedParams.from) {
      params.p_from_date = validatedParams.from
    }

    if (validatedParams.to) {
      params.p_to_date = validatedParams.to
    }

    if (validatedParams.status && validatedParams.status.length > 0) {
      params.p_status = validatedParams.status
    }

    // 4. 调用数据库函数获取统计数据
    const { data, error } = await supabase
      .rpc('get_stats_overview', params)

    if (error) {
      console.error('Stats overview error:', error)
      throw error
    }

    // 5. 返回统计数据
    // 调试日志：查看原始返回数据
    console.log('=== Overview API Debug ===')
    console.log('Raw data type:', typeof data)
    console.log('Is array:', Array.isArray(data))
    console.log('Raw data:', JSON.stringify(data).substring(0, 200))

    // 注意：Supabase RPC 函数可能返回数组，需要提取第一个元素
    const statsData = Array.isArray(data) ? (data[0] || {}) : (data || {})

    console.log('Processed data type:', typeof statsData)
    console.log('Processed data:', JSON.stringify(statsData).substring(0, 200))

    return NextResponse.json({
      success: true,
      data: statsData,
      filters: {
        categoryIds,
        fromDate: fromDate || 'last_30_days',
        toDate: toDate || 'today',
        statuses: statuses.length > 0 ? statuses : 'all'
      }
    })

  } catch (error) {
    console.error('API /stats/overview error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to fetch statistics overview',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
