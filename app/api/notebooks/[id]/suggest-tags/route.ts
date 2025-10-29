import { logger } from '@/lib/utils/logger';
import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { extractKeywords, generateTagSuggestions } from '@/lib/ai/keywords';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// 缓存配置（1分钟）
export const revalidate = 60;

interface SuggestTagsBody {
  regenerate_keywords?: boolean;
  max_suggestions?: number;
}

/**
 * POST /api/notebooks/[id]/suggest-tags
 * 
 * 为笔记生成标签建议
 * 
 * 请求体:
 * - regenerate_keywords: boolean (可选) - 是否重新提取关键词
 * - max_suggestions: number (可选) - 最多返回的建议数量（默认 10）
 * 
 * 响应:
 * - suggested_tags: string[] - AI 建议的新标签
 * - popular_tags: string[] - 用户常用标签
 * - current_tags: string[] - 当前笔记的标签
 * - keywords: string[] - AI 提取的关键词
 * - execution_time_ms: number
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const startTime = Date.now();

  try {
    const { id } = await context.params;
    const body = await request.json() as SuggestTagsBody;
    const { regenerate_keywords = false, max_suggestions = 10 } = body;

    const supabase = await createClient();

    // 验证用户身份
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: '未授权访问' },
        { status: 401 }
      );
    }

    // 获取笔记
    const { data: notebook, error: fetchError } = await supabase
      .from('notebooks')
      .select('id, title, content, tags, ai_keywords, project_id, user_id')
      .eq('id', id)
      .single();

    if (fetchError || !notebook) {
      return NextResponse.json(
        { error: '笔记不存在' },
        { status: 404 }
      );
    }

    // 验证权限
    if (notebook.user_id !== user.id) {
      return NextResponse.json(
        { error: '无权限操作此笔记' },
        { status: 403 }
      );
    }

    const title = notebook.title || '未命名笔记';
    const content = notebook.content || '';
    const currentTags = notebook.tags || [];

    logger.info(`[Suggest Tags API] Processing notebook ${id}`);
    logger.info(`[Suggest Tags API] Current tags:`, currentTags);

    // 提取或使用现有关键词
    let keywords: string[] = [];

    if (regenerate_keywords || !notebook.ai_keywords || notebook.ai_keywords.length === 0) {
      logger.info('[Suggest Tags API] Extracting new keywords with GPT-5-nano...');
      
      // 使用 GPT-5-nano 提取关键词
      try {
        keywords = await extractKeywords(title, content, 10);
        
        // 保存关键词到数据库
        await supabase
          .from('notebooks')
          .update({ ai_keywords: keywords })
          .eq('id', id);
        
        logger.info(`[Suggest Tags API] Extracted ${keywords.length} keywords:`, keywords);
      } catch (error: any) {
        logger.error('[Suggest Tags API] Keyword extraction failed:', error);
        // 降级：使用空关键词列表
        keywords = [];
      }
    } else {
      keywords = notebook.ai_keywords;
      logger.info('[Suggest Tags API] Using cached keywords:', keywords);
    }

    // 获取用户的热门标签
    const { data: popularTagsData } = await supabase
      .rpc('get_popular_tags', {
        p_user_id: user.id,
        p_project_id: notebook.project_id,
        p_limit: 10,
      });

    const popularTags = popularTagsData?.map((item: any) => item.tag) || [];
    logger.info('[Suggest Tags API] Popular tags:', popularTags);

    // 生成标签建议
    const suggestedTags = generateTagSuggestions(
      keywords,
      currentTags,
      popularTags
    ).slice(0, max_suggestions);

    logger.info('[Suggest Tags API] Suggested tags:', suggestedTags);

    // 如果有新建议的标签，更新统计
    if (suggestedTags.length > 0) {
      // 注意：只在用户实际使用标签时才更新统计，这里不更新
      // 更新逻辑应该在用户添加标签后的 API 中
    }

    const executionTime = Date.now() - startTime;

    return NextResponse.json({
      success: true,
      suggested_tags: suggestedTags,
      popular_tags: popularTags,
      current_tags: currentTags,
      keywords,
      execution_time_ms: executionTime,
    });

  } catch (error: any) {
    const executionTime = Date.now() - startTime;
    logger.error('[Suggest Tags API] Error:', error);

    return NextResponse.json(
      {
        error: getErrorMessage(error) || '生成标签建议失败',
        success: false,
        execution_time_ms: executionTime,
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/notebooks/[id]/suggest-tags
 * 
 * 快速获取标签建议（不重新生成关键词）
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    
    // 调用 POST 方法，但不重新生成关键词
    const response = await POST(request, context);
    return response;
  } catch (error: any) {
    logger.error('[Suggest Tags API GET] Error:', error);
    return NextResponse.json(
      { error: getErrorMessage(error) || '获取标签建议失败' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/notebooks/[id]/suggest-tags
 * 
 * 应用标签建议（批量添加标签）
 */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const { tags_to_add } = body;

    if (!tags_to_add || !Array.isArray(tags_to_add)) {
      return NextResponse.json(
        { error: '无效的标签列表' },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // 验证用户身份
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: '未授权访问' },
        { status: 401 }
      );
    }

    // 获取当前标签
    const { data: notebook, error: fetchError } = await supabase
      .from('notebooks')
      .select('id, tags, project_id, user_id')
      .eq('id', id)
      .single();

    if (fetchError || !notebook) {
      return NextResponse.json(
        { error: '笔记不存在' },
        { status: 404 }
      );
    }

    // 验证权限
    if (notebook.user_id !== user.id) {
      return NextResponse.json(
        { error: '无权限操作此笔记' },
        { status: 403 }
      );
    }

    // 合并标签（去重）
    const currentTags = notebook.tags || [];
    const newTags = [...new Set([...currentTags, ...tags_to_add])];

    // 更新笔记标签
    const { error: updateError } = await supabase
      .from('notebooks')
      .update({ tags: newTags })
      .eq('id', id);

    if (updateError) {
      logger.error('[Suggest Tags API PATCH] Update failed:', updateError);
      return NextResponse.json(
        { error: '更新标签失败' },
        { status: 500 }
      );
    }

    // 更新标签统计
    for (const tag of tags_to_add) {
      await supabase.rpc('upsert_tag_stat', {
        p_user_id: user.id,
        p_project_id: notebook.project_id,
        p_tag: tag,
      });
    }

    logger.info(
      `[Suggest Tags API PATCH] Added ${tags_to_add.length} tags to notebook ${id}`,
    );

    return NextResponse.json({
      success: true,
      current_tags: newTags,
      added_tags: tags_to_add,
    });

  } catch (error: any) {
    logger.error('[Suggest Tags API PATCH] Error:', error);
    return NextResponse.json(
      { error: getErrorMessage(error) || '应用标签失败' },
      { status: 500 }
    );
  }
}
