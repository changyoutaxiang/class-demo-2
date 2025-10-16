import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { callOpenRouter } from '@/lib/openrouter/client';
import {
  NOTEBOOK_ANALYSIS_SYSTEM_PROMPT,
  NOTEBOOK_ANALYSIS_USER_PROMPT,
} from '@/lib/ai/prompts/notebook-analysis';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300; // 5 分钟超时

/**
 * POST /api/notebooks/batch-analyze
 * 
 * 批量 AI 分析笔记
 * 
 * Body:
 * - notebook_ids: string[] (可选，不提供则处理所有未分析的笔记)
 * - force: boolean (是否强制重新分析)
 * - limit: number (最多处理多少条，默认 10)
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    
    // 验证用户身份
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: '未授权访问' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { 
      notebook_ids, 
      force = false, 
      limit = 10 
    } = body;

    // 构建查询
    let query = supabase
      .from('notebooks')
      .select('*')
      .eq('is_archived', false);

    // 如果指定了笔记 ID
    if (notebook_ids && Array.isArray(notebook_ids) && notebook_ids.length > 0) {
      query = query.in('id', notebook_ids);
    } else if (!force) {
      // 如果没有强制重新分析，只处理未分析过的笔记
      query = query.is('last_ai_analysis_at', null);
    }

    // 限制数量
    query = query.limit(limit);

    const { data: notebooks, error: fetchError } = await query;

    if (fetchError) {
      console.error('获取笔记列表失败:', fetchError);
      return NextResponse.json(
        { error: '获取笔记列表失败' },
        { status: 500 }
      );
    }

    if (!notebooks || notebooks.length === 0) {
      return NextResponse.json({
        success: true,
        message: '没有需要分析的笔记',
        processed: 0,
        total: 0,
        results: [],
      });
    }

    const results = [];
    let successCount = 0;
    let failCount = 0;

    // 逐个处理笔记
    for (const notebook of notebooks) {
      try {
        const title = notebook.title || '无标题';
        const content = notebook.content || '';

        // 内容太短，跳过
        if (content.trim().length < 50) {
          results.push({
            id: notebook.id,
            title,
            status: 'skipped',
            reason: '内容太短',
          });
          continue;
        }

        // 调用 AI 分析
        const aiResponse = await callOpenRouter({
          messages: [
            { role: 'system', content: NOTEBOOK_ANALYSIS_SYSTEM_PROMPT },
            { role: 'user', content: NOTEBOOK_ANALYSIS_USER_PROMPT(title, content) },
          ],
          model: 'anthropic/claude-3.5-sonnet',
          max_tokens: 2000,
          temperature: 0.3,
        });

        const analysisResult = parseAIResponse(aiResponse);

        // 更新数据库
        const { error: updateError } = await supabase
          .from('notebooks')
          .update({
            ai_metadata: {
              summary: analysisResult.summary,
              keywords: analysisResult.keywords,
              entities: analysisResult.entities,
              actionItems: analysisResult.actionItems,
              decisions: analysisResult.decisions,
              sentiment: analysisResult.sentiment,
              priority: analysisResult.priority,
              quality_score: analysisResult.quality_score,
              quality_suggestions: analysisResult.quality_suggestions,
            },
            ai_summary: analysisResult.summary,
            ai_keywords: analysisResult.keywords,
            ai_quality_score: analysisResult.quality_score,
            last_ai_analysis_at: new Date().toISOString(),
          })
          .eq('id', notebook.id);

        if (updateError) {
          throw updateError;
        }

        results.push({
          id: notebook.id,
          title,
          status: 'success',
          quality_score: analysisResult.quality_score,
        });

        successCount++;

        // 添加短暂延迟，避免 API 限流
        await new Promise(resolve => setTimeout(resolve, 500));

      } catch (error: any) {
        console.error(`分析笔记 ${notebook.id} 失败:`, error);
        results.push({
          id: notebook.id,
          title: notebook.title,
          status: 'failed',
          error: getErrorMessage(error),
        });
        failCount++;
      }
    }

    return NextResponse.json({
      success: true,
      processed: successCount + failCount,
      total: notebooks.length,
      successCount,
      failCount,
      results,
    });

  } catch (error: any) {
    console.error('批量 AI 分析失败:', error);
    return NextResponse.json(
      { error: getErrorMessage(error) || '批量分析失败' },
      { status: 500 }
    );
  }
}

/**
 * 解析 AI 响应
 */
function parseAIResponse(response: string): any {
  try {
    return JSON.parse(response);
  } catch {
    const jsonMatch = response.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[1]);
    }
    
    const braceMatch = response.match(/\{[\s\S]*\}/);
    if (braceMatch) {
      return JSON.parse(braceMatch[0]);
    }
    
    throw new Error('无法解析 AI 响应');
  }
}
