import { logger } from '@/lib/utils/logger';
import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { callOpenRouter } from '@/lib/openrouter/client';
import {
  NOTEBOOK_ANALYSIS_SYSTEM_PROMPT,
  NOTEBOOK_ANALYSIS_USER_PROMPT,
  QUICK_ANALYSIS_PROMPT,
  QUALITY_CHECK_PROMPT,
} from '@/lib/ai/prompts/notebook-analysis';
import { NotebookAIMetadata } from '@/types/notebook';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/notebooks/[id]/ai-analyze
 * 
 * AI 分析笔记内容
 * 
 * Body:
 * - action: 'full' | 'quick' | 'quality' (分析类型)
 * - force: boolean (是否强制重新分析)
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const { id } = await context.params;
    const body = await request.json();
    const { action = 'full', force = false } = body;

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
      .select('*')
      .eq('id', id)
      .single();

    if (fetchError || !notebook) {
      return NextResponse.json(
        { error: '笔记不存在' },
        { status: 404 }
      );
    }

    // 检查是否需要重新分析
    if (!force && notebook.last_ai_analysis_at) {
      const lastAnalysis = new Date(notebook.last_ai_analysis_at);
      const now = new Date();
      const hoursSinceLastAnalysis = (now.getTime() - lastAnalysis.getTime()) / (1000 * 60 * 60);
      
      // 如果 24 小时内已分析过，返回缓存结果
      if (hoursSinceLastAnalysis < 24) {
        return NextResponse.json({
          cached: true,
          ai_metadata: notebook.ai_metadata,
          ai_summary: notebook.ai_summary,
          ai_keywords: notebook.ai_keywords,
          ai_quality_score: notebook.ai_quality_score,
          last_ai_analysis_at: notebook.last_ai_analysis_at,
        });
      }
    }

    const title = notebook.title || '无标题';
    const content = notebook.content || '';

    // 内容太短，不进行分析
    if (content.trim().length < 50) {
      return NextResponse.json(
        { error: '内容太短，无法进行 AI 分析（至少需要 50 个字符）' },
        { status: 400 }
      );
    }

    let aiResponse: any;
    let aiMetadata: Partial<NotebookAIMetadata> = {};
    let aiSummary: string | undefined;
    let aiKeywords: string[] | undefined;
    let aiQualityScore: number | undefined;

    // 根据不同的 action 选择不同的分析策略
    switch (action) {
      case 'quick':
        // 快速分析：仅提取关键词和摘要
        aiResponse = await callOpenRouter({
          messages: [
            { role: 'system', content: NOTEBOOK_ANALYSIS_SYSTEM_PROMPT },
            { role: 'user', content: QUICK_ANALYSIS_PROMPT(title, content) },
          ],
          model: 'anthropic/claude-3.5-sonnet',
          max_tokens: 500,
          temperature: 0.3,
        });
        
        const quickResult = parseAIResponse(aiResponse);
        aiSummary = quickResult.summary;
        aiKeywords = quickResult.keywords;
        aiQualityScore = 50; // 快速分析给默认分数
        break;

      case 'quality':
        // 质量检查
        aiResponse = await callOpenRouter({
          messages: [
            { role: 'system', content: NOTEBOOK_ANALYSIS_SYSTEM_PROMPT },
            { role: 'user', content: QUALITY_CHECK_PROMPT(title, content) },
          ],
          model: 'anthropic/claude-3.5-sonnet',
          max_tokens: 1000,
          temperature: 0.3,
        });
        
        const qualityResult = parseAIResponse(aiResponse);
        aiQualityScore = qualityResult.quality_score;
        aiMetadata.quality_suggestions = qualityResult.quality_suggestions;
        break;

      case 'full':
      default:
        // 完整分析
        aiResponse = await callOpenRouter({
          messages: [
            { role: 'system', content: NOTEBOOK_ANALYSIS_SYSTEM_PROMPT },
            { role: 'user', content: NOTEBOOK_ANALYSIS_USER_PROMPT(title, content) },
          ],
          model: 'anthropic/claude-3.5-sonnet',
          max_tokens: 2000,
          temperature: 0.3,
        });
        
        const fullResult = parseAIResponse(aiResponse);
        aiSummary = fullResult.summary;
        aiKeywords = fullResult.keywords;
        aiQualityScore = fullResult.quality_score;
        aiMetadata = {
          summary: fullResult.summary,
          keywords: fullResult.keywords,
          entities: fullResult.entities,
          actionItems: fullResult.actionItems,
          decisions: fullResult.decisions,
          sentiment: fullResult.sentiment,
          priority: fullResult.priority,
          quality_score: fullResult.quality_score,
          quality_suggestions: fullResult.quality_suggestions,
        };
        break;
    }

    // 更新数据库
    const { error: updateError } = await supabase
      .from('notebooks')
      .update({
        ai_metadata: aiMetadata,
        ai_summary: aiSummary,
        ai_keywords: aiKeywords,
        ai_quality_score: aiQualityScore,
        last_ai_analysis_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (updateError) {
      logger.error('更新 AI 分析结果失败:', updateError);
      return NextResponse.json(
        { error: '保存分析结果失败' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      cached: false,
      action,
      ai_metadata: aiMetadata,
      ai_summary: aiSummary,
      ai_keywords: aiKeywords,
      ai_quality_score: aiQualityScore,
      last_ai_analysis_at: new Date().toISOString(),
    });

  } catch (error: any) {
    logger.error('AI 分析失败:', error);
    return NextResponse.json(
      { error: getErrorMessage(error) || 'AI 分析失败' },
      { status: 500 }
    );
  }
}

/**
 * 解析 AI 响应，提取 JSON 内容
 */
function parseAIResponse(response: string): any {
  try {
    // 尝试直接解析
    return JSON.parse(response);
  } catch {
    // 如果失败，尝试提取 JSON 代码块
    const jsonMatch = response.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[1]);
    }
    
    // 尝试提取大括号之间的内容
    const braceMatch = response.match(/\{[\s\S]*\}/);
    if (braceMatch) {
      return JSON.parse(braceMatch[0]);
    }
    
    throw new Error('无法解析 AI 响应');
  }
}
