/**
 * 相关笔记推荐 API
 * 
 * GET /api/ai/recommendations/notebooks/[id]
 * 
 * 功能：
 * - 基于 1024D 向量相似度推荐相关笔记
 * - 支持相似度阈值调整
 * - 支持分页
 * - 支持项目/分类过滤
 */

import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

// 类型定义
interface RecommendedNotebook {
  id: string;
  title: string;
  similarity: number;
  snippet: string;
  tags: string[];
  project_id?: string;
  created_at: string;
}

interface RecommendationResponse {
  notebookId: string;
  recommendations: RecommendedNotebook[];
  meta: {
    total: number;
    threshold: number;
    avgSimilarity: number;
  };
}

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = createRouteHandlerClient({ cookies });

    // 验证用户身份
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      return NextResponse.json({ error: '未授权' }, { status: 401 });
    }

    const notebookId = params.id;

    // 获取查询参数
    const searchParams = request.nextUrl.searchParams;
    const limit = parseInt(searchParams.get('limit') || '5', 10);
    const threshold = parseFloat(searchParams.get('threshold') || '0.7');
    const projectId = searchParams.get('projectId');
    const excludeArchived = searchParams.get('excludeArchived') !== 'false';

    // 验证参数
    if (limit < 1 || limit > 50) {
      return NextResponse.json(
        { error: 'limit 必须在 1-50 之间' },
        { status: 400 }
      );
    }

    if (threshold < 0 || threshold > 1) {
      return NextResponse.json(
        { error: 'threshold 必须在 0-1 之间' },
        { status: 400 }
      );
    }

    // 检查笔记是否存在且属于当前用户
    const { data: notebook, error: notebookError } = await supabase
      .from('notebooks')
      .select('id, title, content_embedding_v4, created_by')
      .eq('id', notebookId)
      .single();

    if (notebookError || !notebook) {
      return NextResponse.json(
        { error: '笔记不存在' },
        { status: 404 }
      );
    }

    if (notebook.created_by !== session.user.id) {
      return NextResponse.json(
        { error: '无权访问此笔记' },
        { status: 403 }
      );
    }

    // 检查是否有向量嵌入
    if (!notebook.content_embedding_v4) {
      return NextResponse.json(
        {
          notebookId,
          recommendations: [],
          meta: {
            total: 0,
            threshold,
            avgSimilarity: 0,
          },
          message: '该笔记尚未生成向量嵌入，请先生成嵌入',
        },
        { status: 200 }
      );
    }

    // 调用数据库函数获取相关笔记
    const { data: similarNotebooks, error: similarError } = await supabase
      .rpc('get_related_notebooks_v4', {
        notebook_id: notebookId,
        p_limit: limit * 2, // 获取更多结果以便过滤
        similarity_threshold: threshold,
      });

    if (similarError) {
      console.error('查询相关笔记失败:', similarError);
      return NextResponse.json(
        { error: '查询相关笔记失败' },
        { status: 500 }
      );
    }

    // 如果没有结果，直接返回
    if (!similarNotebooks || similarNotebooks.length === 0) {
      return NextResponse.json({
        notebookId,
        recommendations: [],
        meta: {
          total: 0,
          threshold,
          avgSimilarity: 0,
        },
      });
    }

    // 获取相关笔记的详细信息
    const noteIds = similarNotebooks.map((n: any) => n.id);
    let query = supabase
      .from('notebooks')
      .select('id, title, content, tags, project_id, created_at, created_by')
      .in('id', noteIds);

    // 应用过滤条件
    if (excludeArchived) {
      query = query.eq('is_archived', false);
    }

    if (projectId) {
      query = query.eq('project_id', projectId);
    }

    // 确保只返回当前用户的笔记
    query = query.eq('created_by', session.user.id);

    const { data: notebooksDetails, error: detailsError } = await query;

    if (detailsError) {
      console.error('获取笔记详情失败:', detailsError);
      return NextResponse.json(
        { error: '获取笔记详情失败' },
        { status: 500 }
      );
    }

    // 合并相似度分数和详细信息
    const recommendations: RecommendedNotebook[] = notebooksDetails
      .map((note: any) => {
        const similarNote = similarNotebooks.find((s: any) => s.id === note.id);
        if (!similarNote) return null;

        return {
          id: note.id,
          title: note.title,
          similarity: parseFloat(similarNote.similarity_score),
          snippet: generateSnippet(note.content),
          tags: note.tags || [],
          project_id: note.project_id,
          created_at: note.created_at,
        };
      })
      .filter((n): n is RecommendedNotebook => n !== null)
      .slice(0, limit); // 应用最终的 limit

    // 计算元数据
    const avgSimilarity =
      recommendations.length > 0
        ? recommendations.reduce((sum, n) => sum + n.similarity, 0) /
          recommendations.length
        : 0;

    const response: RecommendationResponse = {
      notebookId,
      recommendations,
      meta: {
        total: recommendations.length,
        threshold,
        avgSimilarity: Math.round(avgSimilarity * 1000) / 1000,
      },
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('推荐 API 错误:', error);
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    );
  }
}

/**
 * 生成笔记摘要
 */
function generateSnippet(content: string, maxLength: number = 150): string {
  if (!content) return '';

  // 移除 HTML 标签（如果有）
  const plainText = content.replace(/<[^>]*>/g, '');

  // 移除多余空白
  const cleaned = plainText.replace(/\s+/g, ' ').trim();

  // 截断并添加省略号
  if (cleaned.length <= maxLength) {
    return cleaned;
  }

  return cleaned.substring(0, maxLength).trim() + '...';
}
