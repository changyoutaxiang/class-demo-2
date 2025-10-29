import { logger } from '@/lib/utils/logger';
import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { UpdateNotebookInput } from '@/types/notebook';
import { insertEmbeddingJob, buildEntityContent, getPriorityByOperation } from '@/lib/services/embedding-queue';

// GET /api/notebooks/[id] - 获取单个记事本
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // 验证ID是否有效
    if (!id || id === 'undefined' || id === 'null') {
      return NextResponse.json({ error: 'Invalid notebook ID' }, { status: 400 });
    }

    const supabase = await createClient();

    const { data, error } = await supabase
      .from('notebooks')
      .select(`
        *,
        project:projects!notebooks_project_id_fkey (
          id,
          name
        ),
        task:tasks!notebooks_task_id_fkey (
          id,
          name,
          project_id
        )
      `)
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json({ error: 'Notebook not found' }, { status: 404 });
      }
      logger.error('Error fetching notebook:', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (error) {
    logger.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PUT /api/notebooks/[id] - 更新记事本
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // 验证ID是否有效
    if (!id || id === 'undefined' || id === 'null') {
      return NextResponse.json({ error: 'Invalid notebook ID' }, { status: 400 });
    }

    const supabase = await createClient();
    const body: UpdateNotebookInput = await request.json();

    // 暂时跳过版本检查以避免RLS问题
    /*
    const { data: currentNotebook, error: fetchError } = await supabase
      .from('notebooks')
      .select('version, title, content')
      .eq('id', id)
      .single();

    if (fetchError) {
      if (fetchError.code === 'PGRST116') {
        return NextResponse.json({ error: 'Notebook not found' }, { status: 404 });
      }
      return NextResponse.json({ error: fetchError.message }, { status: 500 });
    }
    */

    // 暂时跳过版本历史功能，避免RLS策略问题
    // TODO: 修复notebook_versions的RLS策略后重新启用
    /*
    if (body.content && body.content !== currentNotebook.content) {
      const newVersion = (currentNotebook.version || 1) + 1;

      // 保存当前版本到历史
      await supabase
        .from('notebook_versions')
        .insert({
          notebook_id: id,
          version: currentNotebook.version || 1,
          title: currentNotebook.title,
          content: currentNotebook.content,
          change_summary: 'Auto-saved version before update',
        });

      // 更新版本号
      body.version = newVersion;
    }
    */

    // 获取当前用户
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: '用户未认证' }, { status: 401 });
    }

    // 更新记事本
    const { data, error } = await supabase
      .from('notebooks')
      .update(body)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      logger.error('Error updating notebook:', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    // 异步入队向量生成任务 (不阻塞响应)
    insertEmbeddingJob({
      entityType: 'notebook',
      entityId: data.id,
      content: buildEntityContent('notebook', data),
      priority: getPriorityByOperation('update'),
      userId: user.id,
    }).catch(err => {
      logger.error('[Notebooks API] 入队失败:', err);
      // 不影响主业务流程,仅记录错误
    });

    return NextResponse.json(data);
  } catch (error) {
    logger.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// DELETE /api/notebooks/[id] - 删除记事本
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // 验证ID是否有效
    if (!id || id === 'undefined' || id === 'null') {
      return NextResponse.json({ error: 'Invalid notebook ID' }, { status: 400 });
    }

    const supabase = await createClient();

    const { error } = await supabase
      .from('notebooks')
      .delete()
      .eq('id', id);

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json({ error: 'Notebook not found' }, { status: 404 });
      }
      logger.error('Error deleting notebook:', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    logger.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}