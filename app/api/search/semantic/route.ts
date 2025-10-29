import { logger } from '@/lib/utils/logger';
import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage} from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { generateQueryEmbedding } from '@/lib/ai/embeddings';

export async function POST(request: NextRequest) {
  try {
    const { query, searchMode = 'hybrid', threshold = 0.5, limit = 10, filters } = await request.json();

    // 验证查询参数
    if (!query || typeof query !== 'string' || query.trim().length === 0) {
      return NextResponse.json(
        { error: '搜索查询不能为空' },
        { status: 400 }
      );
    }

    if (query.length > 500) {
      return NextResponse.json(
        { error: '搜索查询过长，请限制在500字符以内' },
        { status: 400 }
      );
    }

    // 初始化 Supabase 客户端
    const supabase = await createClient();

    // 获取当前用户
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { error: '未授权' },
        { status: 401 }
      );
    }

    // 生成查询的 embedding（使用重构后的函数）
    logger.info('[Semantic Search] 生成搜索查询 embedding...');
    const startTime = Date.now();
    const embeddingResult = await generateQueryEmbedding(query);
    const embeddingTime = Date.now() - startTime;

    logger.info(
      `[Semantic Search] Embedding 生成完成，耗时: ${embeddingTime}ms, tokens: ${embeddingResult.token_usage}, provider: ${embeddingResult.provider}`,
    );

    let results;
    let searchType: 'semantic' | 'hybrid' = searchMode;

    // 根据搜索模式选择不同的函数
    if (searchMode === 'hybrid') {
      // 混合搜索
      const { data, error } = await supabase.rpc('hybrid_search_notebooks_v4', {
        search_query: query,
        query_embedding: JSON.stringify(embeddingResult.embedding),
        match_threshold: threshold,
        match_count: limit,
        filter_user_id: user.id,
        filter_project_id: filters?.projectId || null,
        filter_type: filters?.notebookType || null,
        exclude_archived: filters?.excludeArchived !== false,
      });

      if (error) {
        logger.error('Hybrid search error:', error);
        throw new Error(`混合搜索失败: ${getErrorMessage(error)}`);
      }

      results = data || [];
    } else {
      // 纯语义搜索
      const { data, error } = await supabase.rpc('semantic_search_notebooks_v4', {
        query_embedding: JSON.stringify(embeddingResult.embedding),
        match_threshold: threshold,
        match_count: limit,
        filter_user_id: user.id,
        filter_project_id: filters?.projectId || null,
        filter_type: filters?.notebookType || null,
        exclude_archived: filters?.excludeArchived !== false,
      });

      if (error) {
        logger.error('Semantic search error:', error);
        throw new Error(`语义搜索失败: ${getErrorMessage(error)}`);
      }

      results = data || [];
      searchType = 'semantic';
    }

    const totalTime = Date.now() - startTime;

    return NextResponse.json({
      success: true,
      query,
      searchType,
      results: results.map((r: any) => ({
        id: r.id,
        title: r.title,
        content: r.content,
        contentPreview: r.content_preview,
        type: r.type,
        tags: r.tags || [],
        projectId: r.project_id,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        similarityScore: r.similarity_score || 0,
        keywordScore: r.keyword_score || 0,
        combinedScore: r.combined_score || r.similarity_score || 0,
        matchType: r.match_type || 'semantic',
      })),
      metadata: {
        total: results.length,
        threshold,
        limit,
        embeddingDimensions: embeddingResult.dimensions,
        embeddingModel: embeddingResult.model,
        embeddingProvider: embeddingResult.provider,
        tokensUsed: embeddingResult.token_usage,
        searchTime: totalTime,
        embeddingTime,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Semantic search API error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : '语义搜索失败',
        success: false,
      },
      { status: 500 }
    );
  }
}

// GET 请求用于查询参数搜索（简化版）
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const query = searchParams.get('q') || searchParams.get('query');

    if (!query) {
      return NextResponse.json(
        { error: '缺少搜索查询参数' },
        { status: 400 }
      );
    }

    const threshold = parseFloat(searchParams.get('threshold') || '0.5');
    const limit = parseInt(searchParams.get('limit') || '10');
    const searchMode = searchParams.get('mode') || 'hybrid';

    // 转发到 POST 处理
    return POST(new NextRequest(request.url, {
      method: 'POST',
      headers: request.headers,
      body: JSON.stringify({
        query,
        searchMode,
        threshold,
        limit,
      }),
    }));
  } catch (error) {
    logger.error('Semantic search GET error:', error);
    return NextResponse.json(
      { error: '搜索失败' },
      { status: 500 }
    );
  }
}

// OPTIONS请求处理（CORS）
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}
