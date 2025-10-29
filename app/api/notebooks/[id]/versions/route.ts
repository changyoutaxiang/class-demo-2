import { logger } from '@/lib/utils/logger';
import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';

// GET /api/notebooks/[id]/versions - 获取记事本的版本历史
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const { id } = await params;

    const { data, error } = await supabase
      .from('notebook_versions')
      .select('*')
      .eq('notebook_id', id)
      .order('version', { ascending: false });

    if (error) {
      logger.error('Error fetching versions:', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    return NextResponse.json(data || []);
  } catch (error) {
    logger.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/notebooks/[id]/versions - 创建版本快照
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const body = await request.json();
    const { change_summary } = body;
    const { id } = await params;

    // 获取当前记事本内容
    const { data: notebook, error: fetchError } = await supabase
      .from('notebooks')
      .select('title, content, version')
      .eq('id', id)
      .single();

    if (fetchError || !notebook) {
      return NextResponse.json(
        { error: 'Notebook not found' },
        { status: 404 }
      );
    }

    // 创建版本记录
    const { data, error } = await supabase
      .from('notebook_versions')
      .insert({
        notebook_id: id,
        version: notebook.version || 1,
        title: notebook.title,
        content: notebook.content,
        change_summary: change_summary || 'Manual snapshot',
      })
      .select()
      .single();

    if (error) {
      logger.error('Error creating version:', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    logger.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}