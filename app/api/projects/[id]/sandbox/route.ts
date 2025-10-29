import { logger } from '@/lib/utils/logger';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';

/**
 * 项目沙盘 API 路由
 * GET /api/projects/[id]/sandbox - 获取项目沙盘数据
 */

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getProjectSandboxData } from '@/lib/data/project-sandbox'
import type { ProjectSandboxResponse } from '@/types/project-sandbox'

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient()

    // 1. 验证用户认证
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        {
          error: 'Unauthorized',
          status: 'error',
        } as ProjectSandboxResponse,
        { status: 401 }
      )
    }

    // 2. 获取项目 ID
    const { id: projectId } = await context.params

    if (!projectId) {
      return NextResponse.json(
        {
          error: 'Project ID is required',
          status: 'error',
        } as ProjectSandboxResponse,
        { status: 400 }
      )
    }

    // 3. 获取项目沙盘数据
    const data = await getProjectSandboxData(projectId)

    // 4. 返回成功响应
    return NextResponse.json(
      {
        data,
        status: 'success',
      } as ProjectSandboxResponse,
      { status: 200 }
    )
  } catch (error) {
    logger.error('Project sandbox API error:', error)

    // 处理特定错误
    if (error instanceof Error) {
      if (error.message.includes('不存在') || error.message.includes('无权访问')) {
        return NextResponse.json(
          {
            error: getErrorMessage(error),
            status: 'error',
          } as ProjectSandboxResponse,
          { status: 404 }
        )
      }
    }

    // 返回通用错误
    return NextResponse.json(
      {
        error: 'Internal server error',
        status: 'error',
      } as ProjectSandboxResponse,
      { status: 500 }
    )
  }
}
