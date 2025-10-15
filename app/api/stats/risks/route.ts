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

    // 5. 调用数据库函数获取风险项目
    console.log('Calling get_risk_projects with params:', params)
    const { data, error } = await supabase.rpc('get_risk_projects', params)

    if (error) {
      console.error('Risk projects error:', error)
      console.error('Error details:', JSON.stringify(error, null, 2))
      return NextResponse.json(
        {
          success: false,
          error: 'Failed to fetch risk statistics',
          details: error.message || error.hint || 'Database function error',
          dbError: error
        },
        { status: 500 }
      )
    }

    // 6. 处理返回数据（函数返回 JSON 类型）
    let riskData = data || []

    // 如果返回的是单个 JSON 字符串，尝试解析
    if (Array.isArray(data) && data.length === 1 && typeof data[0] === 'string') {
      try {
        riskData = JSON.parse(data[0])
      } catch (e) {
        console.error('Failed to parse risk JSON:', e)
      }
    }

    // 确保返回数组
    if (!Array.isArray(riskData)) {
      riskData = []
    }

    // 7. 统计风险等级分布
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
