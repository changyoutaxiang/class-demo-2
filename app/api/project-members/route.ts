import { logger } from '@/lib/utils/logger';
/**
 * 项目成员 API 路由
 * GET /api/project-members - 获取项目成员或用户成员关系
 * POST /api/project-members - 添加项目成员
 */

import { NextRequest, NextResponse } from 'next/server'
import {
  getProjectMembers,
  getUserProjectMemberships,
  addProjectMember
} from '@/lib/services/members'

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams
    const projectId = searchParams.get('project_id')
    const userId = searchParams.get('user_id')

    // 如果提供了 project_id,返回项目成员
    if (projectId) {
      const result = await getProjectMembers(projectId)

      if (result.error) {
        // 根据错误类型返回正确的HTTP状态码
        const status =
          result.error.code === 'MEMBER_UNAUTHORIZED' ? 401 :
          result.error.code === 'MEMBER_FORBIDDEN' ? 403 :
          400

        return NextResponse.json(
          { error: result.error.message },
          { status }
        )
      }

      return NextResponse.json({ members: result.data })
    }

    // 如果提供了 user_id,返回用户的项目成员关系
    if (userId) {
      const result = await getUserProjectMemberships(userId)

      if (result.error) {
        return NextResponse.json(
          { error: result.error.message },
          { status: 400 }
        )
      }

      return NextResponse.json({ memberships: result.data })
    }

    return NextResponse.json(
      { error: 'Missing project_id or user_id parameter' },
      { status: 400 }
    )
  } catch (error) {
    logger.error('[GET /api/project-members] Error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()

    const result = await addProjectMember(body)

    if (result.error) {
      const status = result.error.code === 'MEMBER_NOT_PROJECT_ADMIN' ? 403 : 400
      return NextResponse.json(
        { error: result.error.message },
        { status }
      )
    }

    return NextResponse.json({ member: result.data }, { status: 201 })
  } catch (error) {
    logger.error('[POST /api/project-members] Error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
