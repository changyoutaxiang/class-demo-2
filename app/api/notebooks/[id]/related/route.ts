import { logger } from '@/lib/utils/logger';
import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 300; // 缓存5分钟

// GET /api/notebooks/[id]/related - 获取相关记事本推荐（支持 3072D 向量）
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const startTime = Date.now();
  
  try {
    const { id } = await params;
    const supabase = await createClient();
    const limit = parseInt(request.nextUrl.searchParams.get('limit') || '5');
    const threshold = parseFloat(request.nextUrl.searchParams.get('threshold') || '0.7');

    // 验证用户身份
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: '未授权访问' },
        { status: 401 }
      );
    }

    // 检查笔记是否存在且有嵌入
    const { data: sourceNotebook, error: fetchError } = await supabase
      .from('notebooks')
      .select('id, title, content_embedding, content_embedding_v2, content_embedding_v4')
      .eq('id', id)
      .single();

    if (fetchError || !sourceNotebook) {
      return NextResponse.json(
        { error: '笔记不存在' },
        { status: 404 }
      );
    }

    // 确定使用哪个向量字段 (优先级: V4 > V2 > V1)
    const hasV4Embedding = !!sourceNotebook.content_embedding_v4;
    const hasV2Embedding = !!sourceNotebook.content_embedding_v2;
    const hasV1Embedding = !!sourceNotebook.content_embedding;

    let dimension = 0;
    let hasEmbedding = false;

    if (hasV4Embedding) {
      dimension = 1024;
      hasEmbedding = true;
    } else if (hasV2Embedding) {
      dimension = 3072;
      hasEmbedding = true;
    } else if (hasV1Embedding) {
      dimension = 1536;
      hasEmbedding = true;
    }

    // 如果没有嵌入，返回空结果
    if (!hasEmbedding) {
      return NextResponse.json({
        related_notebooks: [],
        total: 0,
        has_embedding: false,
        dimension: 0,
        message: '此笔记尚未生成嵌入，请先生成嵌入',
        execution_time_ms: Date.now() - startTime,
      });
    }

    logger.info(`[Related API] Searching using ${dimension}D vectors`);

    // 调用数据库函数获取相关记事本 (优先使用 V4)
    let data, error;

    if (hasV4Embedding) {
      // 使用 V4 函数 (1024 维)
      const result = await supabase.rpc('get_related_notebooks_v4', {
        notebook_id: id,
        p_limit: limit,
        similarity_threshold: threshold,
      });
      data = result.data;
      error = result.error;
    } else if (hasV2Embedding) {
      // 使用 V2 函数 (3072 维)
      const result = await supabase.rpc('get_related_notebooks_v2', {
        notebook_id: id,
        p_limit: limit,
        similarity_threshold: threshold,
        use_v2_embedding: true,
      });
      data = result.data;
      error = result.error;
    } else {
      // 使用 V1 函数 (1536 维)
      const result = await supabase.rpc('get_related_notebooks_v2', {
        notebook_id: id,
        p_limit: limit,
        similarity_threshold: threshold,
        use_v2_embedding: false,
      });
      data = result.data;
      error = result.error;
    }

    if (error) {
      logger.error('[Related API] Search error:', error);
      return NextResponse.json(
        { error: '查询相关笔记失败', details: error.message },
        { status: 500 }
      );
    }

    // 如果没有找到相关笔记
    if (!data || data.length === 0) {
      return NextResponse.json({
        related_notebooks: [],
        total: 0,
        has_embedding: true,
        dimension,
        message: '未找到相关笔记，尝试降低相似度阈值',
        execution_time_ms: Date.now() - startTime,
      });
    }

    // 获取完整的记事本信息（批量查询）
    const notebookIds = data.map((item: any) => item.id);
    
    const { data: notebooks, error: detailsError } = await supabase
      .from('notebooks')
      .select(`
        id,
        title,
        content,
        type,
        tags,
        ai_summary,
        ai_keywords,
        ai_quality_score,
        created_at,
        updated_at,
        project:projects(id, name),
        task:tasks(id, name)
      `)
      .in('id', notebookIds);

    if (detailsError) {
      logger.error('[Related API] Details error:', detailsError);
      // 降级：只返回基本信息
      return NextResponse.json({
        related_notebooks: data.map((item: any) => ({
          id: item.id,
          title: item.title,
          similarity_score: item.similarity_score,
          relation_type: item.relation_type,
        })),
        total: data.length,
        has_embedding: true,
        dimension,
        execution_time_ms: Date.now() - startTime,
      });
    }

    // 合并相似度信息和笔记详情
    const enrichedNotebooks = data.map((relatedItem: any) => {
      const notebook = notebooks?.find((n: any) => n.id === relatedItem.id);
      
      if (!notebook) return null;

      return {
        id: notebook.id,
        title: notebook.title,
        similarity_score: relatedItem.similarity_score,
        relation_type: relatedItem.relation_type,
        content_preview: notebook.content 
          ? notebook.content.substring(0, 150) + (notebook.content.length > 150 ? '...' : '')
          : '',
        type: notebook.type,
        tags: notebook.tags || [],
        ai_summary: notebook.ai_summary,
        ai_keywords: notebook.ai_keywords || [],
        ai_quality_score: notebook.ai_quality_score,
        project: notebook.project,
        task: notebook.task,
        created_at: notebook.created_at,
        updated_at: notebook.updated_at,
      };
    }).filter(Boolean); // 过滤掉 null

    const executionTime = Date.now() - startTime;

    logger.info(
      `[Related API] Found ${enrichedNotebooks.length} related notebooks in ${executionTime}ms`,
    );

    return NextResponse.json({
      related_notebooks: enrichedNotebooks,
      total: enrichedNotebooks.length,
      has_embedding: true,
      dimension,
      threshold_used: threshold,
      execution_time_ms: executionTime,
    });

  } catch (error: any) {
    const executionTime = Date.now() - startTime;
    logger.error('[Related API] Error:', error);
    
    return NextResponse.json(
      {
        error: getErrorMessage(error) || '查询相关笔记失败',
        execution_time_ms: executionTime,
      },
      { status: 500 }
    );
  }
}
