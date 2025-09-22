import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// GET /api/notebooks/search - 智能搜索记事本
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const searchParams = request.nextUrl.searchParams;

    const query = searchParams.get('q') || '';
    const projectId = searchParams.get('project_id');
    const taskId = searchParams.get('task_id');
    const tags = searchParams.get('tags')?.split(',').filter(Boolean);
    const limit = parseInt(searchParams.get('limit') || '20');
    const offset = parseInt(searchParams.get('offset') || '0');

    if (!query.trim()) {
      return NextResponse.json({
        notebooks: [],
        total: 0,
        query: '',
        message: '请输入搜索关键词'
      });
    }

    // 调用数据库搜索函数
    const { data, error } = await supabase.rpc('search_notebooks', {
      search_query: query,
      p_project_id: projectId,
      p_task_id: taskId,
      p_tags: tags,
      p_limit: limit,
      p_offset: offset
    });

    if (error) {
      console.error('Search error:', error);
      return NextResponse.json(
        { error: '搜索失败', details: error.message },
        { status: 500 }
      );
    }

    // 记录搜索历史（异步，不影响响应）
    supabase
      .from('notebook_search_history')
      .insert({
        search_query: query,
        result_count: data?.length || 0
      })
      .then(() => {
        // 静默处理，不影响主流程
      })
      .catch(err => {
        console.error('Failed to log search history:', err);
      });

    // 获取总数（用于分页）
    const { count } = await supabase
      .from('notebooks')
      .select('id', { count: 'exact', head: true })
      .or(`title.ilike.%${query}%,content.ilike.%${query}%`);

    return NextResponse.json({
      notebooks: data || [],
      total: count || 0,
      query,
      limit,
      offset,
      has_more: (offset + limit) < (count || 0)
    });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: '服务器错误' },
      { status: 500 }
    );
  }
}

// POST /api/notebooks/search/suggestions - 获取搜索建议
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { query } = await request.json();

    if (!query || query.length < 2) {
      return NextResponse.json({ suggestions: [] });
    }

    const { data, error } = await supabase.rpc('get_search_suggestions', {
      partial_query: query,
      p_limit: 10
    });

    if (error) {
      console.error('Suggestions error:', error);
      return NextResponse.json({ suggestions: [] });
    }

    return NextResponse.json({ suggestions: data || [] });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json({ suggestions: [] });
  }
}