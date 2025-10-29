/**
 * OKR Key Result 状态切换 API
 * PATCH /api/projects/[id]/okr/key-results/[krId]
 * 更新单个 Key Result 的 isAchieved 状态
 */

import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; krId: string }> }
) {
  try {
    const supabase = await createClient()

    // 1. 验证用户身份
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (!user || authError) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Await params (Next.js 15 requirement)
    const params = await context.params
    const projectId = params.id
    const krId = params.krId

    // 2. 获取请求体
    const body = await req.json()
    const { isAchieved } = body

    if (typeof isAchieved !== 'boolean') {
      return NextResponse.json(
        { error: 'Invalid request body: isAchieved must be boolean' },
        { status: 400 }
      )
    }

    // 3. 获取项目（验证权限）
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('okr_key_results, created_by')
      .eq('id', projectId)
      .single()

    if (projectError || !project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    // 验证用户权限
    if (project.created_by !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // 4. 更新 Key Result 状态
    const keyResults = (project.okr_key_results as any[]) || []
    const updatedKeyResults = keyResults.map((kr) => {
      if (kr.id === krId) {
        return { ...kr, isAchieved }
      }
      return kr
    })

    // 5. 保存到数据库
    const { error: updateError } = await supabase
      .from('projects')
      .update({ okr_key_results: updatedKeyResults })
      .eq('id', projectId)

    if (updateError) {
      console.error('[OKR API] Failed to update key result:', updateError)
      return NextResponse.json(
        { error: 'Failed to update key result' },
        { status: 500 }
      )
    }

    // 6. 返回成功
    return NextResponse.json({
      success: true,
      data: { id: krId, isAchieved },
    })
  } catch (error) {
    console.error('[OKR API] Unexpected error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
