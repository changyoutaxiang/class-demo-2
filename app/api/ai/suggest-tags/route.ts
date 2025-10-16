import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  try {
    const { notebookId, currentTags = [], projectId } = await request.json();

    if (!notebookId) {
      return NextResponse.json(
        { error: '缺少笔记 ID' },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: '未授权' },
        { status: 401 }
      );
    }

    // 1. 基于相似笔记的标签推荐
    const { data: similarTagsData, error: similarError } = await supabase.rpc(
      'suggest_tags_from_similar_notebooks',
      {
        p_notebook_id: notebookId,
        p_similarity_threshold: 0.6,
        p_max_similar_notebooks: 10,
        p_max_suggestions: 8,
      }
    );

    if (similarError) {
      console.error('Similar tags error:', similarError);
    }

    const similarTags = (similarTagsData || []).map((item: any) => ({
      tag: item.tag,
      frequency: parseInt(item.frequency),
      avgSimilarity: parseFloat(item.avg_similarity),
      sourceCount: item.source_count,
      confidenceScore: parseFloat(item.confidence_score),
      source: 'similar' as const,
    }));

    // 2. 基于已有标签的共现推荐
    let coOccurringTags: any[] = [];
    if (currentTags.length > 0) {
      const { data: coOccurringData, error: coError } = await supabase.rpc(
        'get_co_occurring_tags',
        {
          p_existing_tags: currentTags,
          p_user_id: user.id,
          p_limit: 5,
        }
      );

      if (coError) {
        console.error('Co-occurring tags error:', coError);
      }

      coOccurringTags = (coOccurringData || []).map((item: any) => ({
        tag: item.tag,
        coOccurrenceCount: parseInt(item.co_occurrence_count),
        confidence: parseFloat(item.confidence),
        source: 'co-occurring' as const,
      }));
    }

    // 3. 项目热门标签
    let projectPopularTags: any[] = [];
    if (projectId) {
      const { data: projectTagsData, error: projectError } = await supabase.rpc(
        'get_popular_tags_in_project',
        {
          p_project_id: projectId,
          p_user_id: user.id,
          p_limit: 8,
        }
      );

      if (projectError) {
        console.error('Project tags error:', projectError);
      }

      projectPopularTags = (projectTagsData || [])
        .filter((item: any) => !currentTags.includes(item.tag))
        .map((item: any) => ({
          tag: item.tag,
          usageCount: parseInt(item.usage_count),
          lastUsed: item.last_used,
          source: 'project-popular' as const,
        }));
    }

    // 4. 用户全局热门标签
    const { data: userTagsData, error: userError } = await supabase.rpc(
      'get_popular_tags_for_user',
      {
        p_user_id: user.id,
        p_limit: 10,
      }
    );

    if (userError) {
      console.error('User tags error:', userError);
    }

    const userPopularTags = (userTagsData || [])
      .filter((item: any) => !currentTags.includes(item.tag))
      .map((item: any) => ({
        tag: item.tag,
        usageCount: parseInt(item.usage_count),
        lastUsed: item.last_used,
        projectCount: parseInt(item.project_count),
        source: 'user-popular' as const,
      }));

    // 5. 合并和去重建议
    const allSuggestions = [
      ...similarTags,
      ...coOccurringTags,
      ...projectPopularTags,
      ...userPopularTags,
    ];

    // 按标签名去重，保留评分最高的
    const uniqueSuggestions = Array.from(
      new Map(
        allSuggestions.map((item) => [
          item.tag,
          {
            ...item,
            // 计算综合评分
            score:
              (item.confidenceScore || 0) * 1.5 +
              (item.confidence || 0) * 1.2 +
              (item.usageCount || 0) * 0.1,
          },
        ])
      ).values()
    ).sort((a, b) => (b.score || 0) - (a.score || 0));

    return NextResponse.json({
      success: true,
      suggestions: {
        // 最推荐的（综合评分）
        recommended: uniqueSuggestions.slice(0, 5),
        // 基于相似内容
        fromSimilar: similarTags.slice(0, 5),
        // 经常一起使用
        coOccurring: coOccurringTags.slice(0, 3),
        // 项目热门
        projectPopular: projectPopularTags.slice(0, 5),
        // 用户热门
        userPopular: userPopularTags.slice(0, 5),
      },
      metadata: {
        notebookId,
        totalSuggestions: uniqueSuggestions.length,
        sources: {
          similar: similarTags.length,
          coOccurring: coOccurringTags.length,
          projectPopular: projectPopularTags.length,
          userPopular: userPopularTags.length,
        },
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Suggest tags API error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : '标签推荐失败',
        success: false,
      },
      { status: 500 }
    );
  }
}

// GET 请求（简化版）
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const notebookId = searchParams.get('notebookId');
    const projectId = searchParams.get('projectId');

    if (!notebookId) {
      return NextResponse.json(
        { error: '缺少笔记 ID' },
        { status: 400 }
      );
    }

    return POST(
      new NextRequest(request.url, {
        method: 'POST',
        headers: request.headers,
        body: JSON.stringify({
          notebookId,
          projectId,
          currentTags: [],
        }),
      })
    );
  } catch (error) {
    console.error('Suggest tags GET error:', error);
    return NextResponse.json(
      { error: '标签推荐失败' },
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
