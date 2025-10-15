import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

/**
 * GET /api/stats/resources
 * 获取资源负载统计数据
 */
export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient()

    // 1. 验证用户身份
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (!user || authError) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // 2. 调用数据库函数获取资源统计 (传递用户ID)
    const { data, error } = await supabase.rpc('get_resource_stats', {
      p_user_id: user.id
    })

    if (error) {
      console.error('Resource stats error:', error)
      throw error
    }

    // 3. 返回资源统计数据
    return NextResponse.json({
      success: true,
      data: data || []
    })

  } catch (error) {
    console.error('API /stats/resources error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to fetch resource statistics',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
