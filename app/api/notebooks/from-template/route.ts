import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// POST - 从模板创建记事本
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const body = await request.json()

    const { templateId, title, projectId, taskId, variables } = body

    if (!templateId || !title) {
      return NextResponse.json(
        { error: '模板ID和标题不能为空' },
        { status: 400 }
      )
    }

    // 确保只能关联到项目或任务之一
    if (projectId && taskId) {
      return NextResponse.json(
        { error: '记事本只能关联到项目或任务之一' },
        { status: 400 }
      )
    }

    // 获取模板
    const { data: template, error: templateError } = await supabase
      .from('notebook_templates')
      .select('*')
      .eq('id', templateId)
      .single()

    if (templateError || !template) {
      console.error('获取模板失败:', templateError)
      return NextResponse.json(
        { error: '模板不存在' },
        { status: 404 }
      )
    }

    // 替换模板变量
    let content = template.content
    if (variables && Object.keys(variables).length > 0) {
      Object.entries(variables).forEach(([key, value]) => {
        const regex = new RegExp(`{{${key}}}`, 'g')
        content = content.replace(regex, value as string)
      })
    }

    // 如果有未替换的变量，使用默认值或空字符串替换
    if (template.variables) {
      Object.entries(template.variables as Record<string, string>).forEach(([key, defaultValue]) => {
        const regex = new RegExp(`{{${key}}}`, 'g')
        content = content.replace(regex, defaultValue || '')
      })
    }

    // 创建记事本
    const { data: notebook, error: notebookError } = await supabase
      .from('notebooks')
      .insert({
        title,
        content,
        content_type: 'markdown',
        type: template.type,
        project_id: projectId || null,
        task_id: taskId || null,
        template_id: templateId,
        tags: [],
        is_archived: false
      })
      .select()
      .single()

    if (notebookError) {
      console.error('创建记事本失败:', notebookError)
      return NextResponse.json(
        { error: '创建记事本失败' },
        { status: 500 }
      )
    }

    // 更新模板使用次数
    await supabase
      .from('notebook_templates')
      .update({ usage_count: template.usage_count + 1 })
      .eq('id', templateId)

    return NextResponse.json(notebook)
  } catch (error) {
    console.error('从模板创建记事本出错:', error)
    return NextResponse.json(
      { error: '服务器错误' },
      { status: 500 }
    )
  }
}