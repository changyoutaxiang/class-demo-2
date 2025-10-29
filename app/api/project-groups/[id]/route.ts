import { logger } from '@/lib/utils/logger';
import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { clearCategoriesCache } from '@/lib/services/notebook-categories';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const body = await request.json();
    const { id } = await params;

    const { name, description, display_order } = body;

    if (!name) {
      return NextResponse.json({ error: '项目组名称不能为空' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('project_groups')
      .update({
        name,
        description: description || null,
        display_order: display_order || 0,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      logger.error('更新项目组失败:', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    if (!data) {
      return NextResponse.json({ error: '项目组不存在' }, { status: 404 });
    }

    // 清除记事本分类缓存，确保名称同步
    clearCategoriesCache();

    return NextResponse.json(data);
  } catch (error) {
    logger.error('更新项目组错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const { id } = await params;

    // 检查是否有关联的项目
    const { data: projects, error: projectsError } = await supabase
      .from('projects')
      .select('id')
      .eq('project_group_id', id)
      .limit(1);

    if (projectsError) {
      logger.error('检查关联项目失败:', projectsError);
      return NextResponse.json({ error: projectsError.message }, { status: 500 });
    }

    if (projects && projects.length > 0) {
      return NextResponse.json(
        { error: '该项目组下还有项目，无法删除' },
        { status: 400 }
      );
    }

    const { error } = await supabase
      .from('project_groups')
      .delete()
      .eq('id', id);

    if (error) {
      logger.error('删除项目组失败:', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    return NextResponse.json({ message: '项目组删除成功' });
  } catch (error) {
    logger.error('删除项目组错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}