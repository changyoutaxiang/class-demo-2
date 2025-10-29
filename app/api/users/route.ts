import { logger } from '@/lib/utils/logger';
/**
 * 用户 API 路由
 * GET /api/users - 获取用户列表
 * POST /api/users - 创建用户
 */

import { NextRequest, NextResponse } from 'next/server'
import { getActiveUsers, searchUsers, createUser } from '@/lib/services/users'

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams
    const status = searchParams.get('status')

    // 如果指定了 status=active,返回活跃用户
    if (status === 'active') {
      const result = await getActiveUsers()

      if (result.error) {
        return NextResponse.json(
          { error: result.error.message },
          { status: 400 }
        )
      }

      return NextResponse.json({ users: result.data })
    }

    // 否则执行搜索
    const query = searchParams.get('query') || undefined
    const roles = searchParams.get('roles')?.split(',') || undefined
    const departments = searchParams.get('departments')?.split(',') || undefined
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!) : undefined
    const offset = searchParams.get('offset') ? parseInt(searchParams.get('offset')!) : undefined

    const result = await searchUsers({
      query,
      roles: roles as any,
      departments,
      limit,
      offset
    })

    if (result.error) {
      return NextResponse.json(
        { error: result.error.message },
        { status: 400 }
      )
    }

    return NextResponse.json({
      users: result.data?.users || [],
      total: result.data?.total || 0
    })
  } catch (error) {
    logger.error('[GET /api/users] Error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()

    const result = await createUser(body)

    if (result.error) {
      return NextResponse.json(
        { error: result.error.message },
        { status: 400 }
      )
    }

    return NextResponse.json({ user: result.data }, { status: 201 })
  } catch (error) {
    logger.error('[POST /api/users] Error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
