import { logger } from '@/lib/utils/logger';
/**
 * 调试 API - 详细检查 project_members 查询问题
 */

import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams
    const projectId = searchParams.get('project_id')

    if (!projectId) {
      return NextResponse.json({
        error: 'Missing project_id parameter'
      }, { status: 400 })
    }

    const supabase = await createClient()
    const result: any = {
      projectId,
      checks: []
    }

    // 检查 1: 获取当前用户
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    result.checks.push({
      name: '获取当前用户',
      success: !!user && !authError,
      data: user ? {
        id: user.id,
        email: user.email
      } : null,
      error: authError?.message
    })

    if (!user) {
      return NextResponse.json(result, { status: 200 })
    }

    // 检查 2: 查询 users 表
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('id, email, name, auth_user_id')
      .eq('id', user.id)
      .single()

    result.checks.push({
      name: '查询 users 表',
      success: !!userData && !userError,
      data: userData,
      error: userError?.message
    })

    // 检查 3: 查询 project_members (会受 RLS 限制)
    const { data: members, error: membersError } = await supabase
      .from('project_members')
      .select('*')
      .eq('project_id', projectId)

    result.checks.push({
      name: '查询 project_members (受 RLS 限制)',
      success: !membersError,
      data: members,
      error: membersError ? {
        message: membersError.message,
        code: membersError.code,
        details: membersError.details,
        hint: membersError.hint
      } : null
    })

    // 检查 4: 检查用户是否在成员中
    if (members && members.length > 0) {
      const isCurrentUserMember = members.some(m => m.user_id === user.id)
      result.checks.push({
        name: '当前用户是否是项目成员',
        success: isCurrentUserMember,
        data: {
          currentUserId: user.id,
          memberIds: members.map(m => m.user_id),
          isCurrentUserMember
        }
      })
    }

    return NextResponse.json(result, { status: 200 })
  } catch (error) {
    logger.error('[DEBUG] Error:', error)
    return NextResponse.json({
      error: 'Internal server error',
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 })
  }
}
