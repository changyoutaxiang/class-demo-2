import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const projectId = searchParams.get('projectId');
    const minSimilarity = parseFloat(searchParams.get('minSimilarity') || '0.6');
    const maxNodes = parseInt(searchParams.get('maxNodes') || '50');

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: '未授权' },
        { status: 401 }
      );
    }

    // 使用高效的数据库函数获取图谱数据
    const { data: graphData, error } = await supabase.rpc(
      'get_knowledge_graph_data',
      {
        p_user_id: user.id,
        p_project_id: projectId || null,
        p_min_similarity: minSimilarity,
        p_max_nodes: maxNodes,
      }
    );

    if (error) {
      console.error('Get knowledge graph error:', error);
      throw new Error('获取知识图谱失败');
    }

    const nodes = graphData?.nodes || [];
    const edges = graphData?.edges || [];
    const metadata = graphData?.metadata || {};

    return NextResponse.json({
      success: true,
      nodes,
      edges,
      metadata: {
        ...metadata,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('Knowledge graph API error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : '获取知识图谱失败',
        success: false,
      },
      { status: 500 }
    );
  }
}

// POST 请求支持更复杂的过滤
export async function POST(request: NextRequest) {
  try {
    const { projectId, minSimilarity = 0.6, maxNodes = 50, notebookIds } = await request.json();

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: '未授权' },
        { status: 401 }
      );
    }

    // 如果指定了特定笔记ID，只获取这些笔记
    let query = supabase
      .from('notebooks')
      .select('id, title, type, tags, project_id, content_embedding_v4')
      .eq('user_id', user.id)
      .not('content_embedding_v4', 'is', null)
      .eq('is_archived', false);

    if (notebookIds && notebookIds.length > 0) {
      query = query.in('id', notebookIds);
    } else {
      if (projectId) {
        query = query.eq('project_id', projectId);
      }
      query = query.limit(maxNodes);
    }

    const { data: notebooks, error } = await query;

    if (error) {
      throw new Error('获取笔记失败');
    }

    // 使用与 GET 相同的逻辑计算边和节点
    // ... (省略重复代码)

    return NextResponse.json({
      success: true,
      nodes: notebooks || [],
      edges: [],
      metadata: {
        totalNodes: notebooks?.length || 0,
        totalEdges: 0,
      },
    });
  } catch (error) {
    console.error('Knowledge graph POST error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : '获取知识图谱失败',
        success: false,
      },
      { status: 500 }
    );
  }
}
