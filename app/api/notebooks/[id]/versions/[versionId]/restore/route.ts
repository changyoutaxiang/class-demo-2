import { logger } from '@/lib/utils/logger';
import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';

// POST /api/notebooks/[id]/versions/[versionId]/restore - 恢复到指定版本
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; versionId: string }> }
) {
  try {
    const supabase = await createClient();
    const { id, versionId } = await params;

    // 获取要恢复的版本
    const { data: version, error: versionError } = await supabase
      .from('notebook_versions')
      .select('*')
      .eq('id', versionId)
      .eq('notebook_id', id)
      .single();

    if (versionError || !version) {
      return NextResponse.json(
        { error: 'Version not found' },
        { status: 404 }
      );
    }

    // 获取当前记事本状态
    const { data: currentNotebook, error: currentError } = await supabase
      .from('notebooks')
      .select('version, title, content')
      .eq('id', id)
      .single();

    if (currentError || !currentNotebook) {
      return NextResponse.json(
        { error: 'Notebook not found' },
        { status: 404 }
      );
    }

    // 保存当前版本到历史
    await supabase
      .from('notebook_versions')
      .insert({
        notebook_id: id,
        version: currentNotebook.version || 1,
        title: currentNotebook.title,
        content: currentNotebook.content,
        change_summary: `Before restoring to version ${version.version}`,
      });

    // 更新记事本为指定版本的内容
    const newVersion = (currentNotebook.version || 1) + 1;
    const { data, error } = await supabase
      .from('notebooks')
      .update({
        title: version.title,
        content: version.content,
        version: newVersion,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      logger.error('Error restoring version:', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    return NextResponse.json({
      notebook: data,
      message: `成功恢复到版本 ${version.version}`,
    });
  } catch (error) {
    logger.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}