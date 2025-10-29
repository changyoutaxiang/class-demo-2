import { logger } from '@/lib/utils/logger';
/**
 * 单个用户 API 路由
 * GET /api/users/[id] - 获取用户信息
 * PATCH /api/users/[id] - 更新用户信息
 * DELETE /api/users/[id] - 删除用户
 */

import { NextRequest, NextResponse } from 'next/server'
import { getUserById, updateUser, deleteUser } from '@/lib/services/users'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const result = await getUserById(id)

    if (result.error) {
      const status = result.error.code === 'USER_NOT_FOUND' ? 404 : 400
      return NextResponse.json(
        { error: result.error.message },
        { status }
      )
    }

    return NextResponse.json({ user: result.data })
  } catch (error) {
    logger.error('[GET /api/users/[id]] Error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await req.json()

    const result = await updateUser(id, body)

    if (result.error) {
      const status = result.error.code === 'USER_NOT_FOUND' ? 404 : 400
      return NextResponse.json(
        { error: result.error.message },
        { status }
      )
    }

    return NextResponse.json({ user: result.data })
  } catch (error) {
    logger.error('[PATCH /api/users/[id]] Error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const result = await deleteUser(id)

    if (result.error) {
      const status = result.error.code === 'USER_NOT_FOUND' ? 404 : 400
      return NextResponse.json(
        { error: result.error.message },
        { status }
      )
    }

    return NextResponse.json({ success: true }, { status: 200 })
  } catch (error) {
    logger.error('[DELETE /api/users/[id]] Error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
