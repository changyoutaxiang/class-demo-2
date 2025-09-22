import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// GET /api/notebooks/[id]/versions - 获取记事本的版本历史
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('notebook_versions')
      .select('*')
      .eq('notebook_id', params.id)
      .order('version', { ascending: false });

    if (error) {
      console.error('Error fetching versions:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data || []);
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/notebooks/[id]/versions - 创建版本快照
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = await createClient();
    const body = await request.json();
    const { change_summary } = body;

    // 获取当前记事本内容
    const { data: notebook, error: fetchError } = await supabase
      .from('notebooks')
      .select('title, content, version')
      .eq('id', params.id)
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
        notebook_id: params.id,
        version: notebook.version || 1,
        title: notebook.title,
        content: notebook.content,
        change_summary: change_summary || 'Manual snapshot',
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating version:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}