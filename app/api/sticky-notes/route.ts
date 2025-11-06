import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

// GET - 获取项目的便利贴
export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const projectId = searchParams.get('projectId')

    if (!projectId) {
      return NextResponse.json({ error: 'Project ID is required' }, { status: 400 })
    }

    // 验证用户是否有权限访问该项目
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('id, created_by')
      .eq('id', projectId)
      .single()

    if (projectError || !project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    if (project.created_by !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // 获取便利贴数据
    const { data, error } = await supabase
      .from('sticky_notes')
      .select('*')
      .eq('project_id', projectId)
      .order('note_number')

    if (error) throw error

    // 确保返回2张便利贴（如果没有则创建空记录）
    const notes: Record<number, string> = { 1: '', 2: '' }
    data?.forEach(note => {
      notes[note.note_number] = note.content
    })

    return NextResponse.json({
      notes,
      updated_at: data?.find(d => d.note_number === 1)?.updated_at
    })
  } catch (error) {
    console.error('Error fetching sticky notes:', error)
    // 返回空数据而不是错误，让前端优雅降级
    return NextResponse.json({
      notes: { 1: '', 2: '' },
      updated_at: null,
      error: 'Table not available yet'
    }, { status: 200 })
  }
}

// PATCH - 更新便利贴内容
export async function PATCH(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const { projectId, noteNumber, content } = body

    if (!projectId || !noteNumber || content === undefined) {
      return NextResponse.json(
        { error: 'projectId, noteNumber and content are required' },
        { status: 400 }
      )
    }

    // 验证用户是否有权限访问该项目
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('id, created_by')
      .eq('id', projectId)
      .single()

    if (projectError || !project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    if (project.created_by !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // 使用 upsert 插入或更新便利贴
    const { data, error } = await supabase
      .from('sticky_notes')
      .upsert(
        {
          project_id: projectId,
          note_number: noteNumber,
          content: content
        },
        {
          onConflict: 'project_id,note_number'
        }
      )
      .select()

    if (error) throw error

    return NextResponse.json({
      success: true,
      note: data?.[0]
    })
  } catch (error) {
    console.error('Error updating sticky note:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
