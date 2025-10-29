import { logger } from '@/lib/utils/logger';
/**
 * 用户工作负载 API 路由
 * GET /api/users/[id]/workload - 获取用户工作负载
 */

import { NextRequest, NextResponse } from 'next/server'
import { calculateMemberWorkload } from '@/lib/services/members'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const result = await calculateMemberWorkload(id)

    if (result.error) {
      const status = result.error.code === 'MEMBER_USER_NOT_FOUND' ? 404 : 400
      return NextResponse.json(
        { error: result.error.message },
        { status }
      )
    }

    return NextResponse.json({ workload: result.data })
  } catch (error) {
    logger.error('[GET /api/users/[id]/workload] Error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
