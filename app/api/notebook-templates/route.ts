import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// GET - 获取所有模板
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()

    const { data: templates, error } = await supabase
      .from('notebook_templates')
      .select('*')
      .order('is_system', { ascending: false })
      .order('usage_count', { ascending: false })
      .order('created_at', { ascending: false })

    if (error) {
      console.error('获取模板失败:', error)
      return NextResponse.json(
        { error: '获取模板失败' },
        { status: 500 }
      )
    }

    return NextResponse.json(templates || [])
  } catch (error) {
    console.error('获取模板出错:', error)
    return NextResponse.json(
      { error: '服务器错误' },
      { status: 500 }
    )
  }
}

// POST - 创建自定义模板
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const body = await request.json()

    const { name, description, type, content, variables } = body

    if (!name || !content || !type) {
      return NextResponse.json(
        { error: '模板名称、类型和内容不能为空' },
        { status: 400 }
      )
    }

    const { data: template, error } = await supabase
      .from('notebook_templates')
      .insert({
        name,
        description,
        type,
        content,
        variables: variables || {},
        is_system: false
      })
      .select()
      .single()

    if (error) {
      console.error('创建模板失败:', error)
      return NextResponse.json(
        { error: '创建模板失败' },
        { status: 500 }
      )
    }

    return NextResponse.json(template)
  } catch (error) {
    console.error('创建模板出错:', error)
    return NextResponse.json(
      { error: '服务器错误' },
      { status: 500 }
    )
  }
}