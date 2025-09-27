import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// GET /api/notebooks/[id]/related - 获取相关记事本推荐
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const limit = parseInt(request.nextUrl.searchParams.get('limit') || '5');

    // 调用数据库函数获取相关记事本
    const { data, error } = await supabase.rpc('get_related_notebooks', {
      notebook_id: id,
      p_limit: limit
    });

    if (error) {
      console.error('Error fetching related notebooks:', error);
      return NextResponse.json(
        { error: '获取相关记事本失败', details: error.message },
        { status: 500 }
      );
    }

    // 获取完整的记事本信息
    if (data && data.length > 0) {
      const notebookIds = data.map((item: any) => item.id);
      const { data: notebooks } = await supabase
        .from('notebooks')
        .select(`
          id,
          title,
          content_preview,
          type,
          tags,
          project:projects!notebooks_project_id_fkey (
            id,
            name
          ),
          task:tasks!notebooks_task_id_fkey (
            id,
            name
          ),
          created_at,
          updated_at
        `)
        .in('id', notebookIds);

      // 合并相关性信息
      const enrichedData = data.map((item: any) => {
        const notebook = notebooks?.find((n: any) => n.id === item.id);
        return {
          ...notebook,
          similarity_score: item.similarity_score,
          relation_type: item.relation_type
        };
      });

      return NextResponse.json({
        related_notebooks: enrichedData,
        total: enrichedData.length
      });
    }

    return NextResponse.json({
      related_notebooks: [],
      total: 0
    });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: '服务器错误' },
      { status: 500 }
    );
  }
}