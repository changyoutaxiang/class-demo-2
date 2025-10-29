import { logger } from '@/lib/utils/logger';
/**
 * 单个项目成员 API 路由
 * PATCH /api/project-members/[id] - 更新项目成员信息
 * DELETE /api/project-members/[id] - 移除项目成员
 */

import { NextRequest, NextResponse } from 'next/server'
import { updateProjectMember, removeProjectMember } from '@/lib/services/members'

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await req.json()

    const result = await updateProjectMember(id, body)

    if (result.error) {
      const statusMap: Record<string, number> = {
        'MEMBER_NOT_FOUND': 404,
        'MEMBER_NOT_PROJECT_ADMIN': 403,
        'MEMBER_CANNOT_CHANGE_OWNER_ROLE': 403
      }
      const status = statusMap[result.error.code] || 400

      return NextResponse.json(
        { error: result.error.message },
        { status }
      )
    }

    return NextResponse.json({ member: result.data })
  } catch (error) {
    logger.error('[PATCH /api/project-members/[id]] Error:', error)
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
    const result = await removeProjectMember(id)

    if (result.error) {
      const statusMap: Record<string, number> = {
        'MEMBER_NOT_FOUND': 404,
        'MEMBER_NOT_PROJECT_ADMIN': 403,
        'MEMBER_CANNOT_REMOVE_OWNER': 403
      }
      const status = statusMap[result.error.code] || 400

      return NextResponse.json(
        { error: result.error.message },
        { status }
      )
    }

    return NextResponse.json({ success: true }, { status: 200 })
  } catch (error) {
    logger.error('[DELETE /api/project-members/[id]] Error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
