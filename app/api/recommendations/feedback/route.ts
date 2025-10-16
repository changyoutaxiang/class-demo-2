/**
 * 推荐反馈 API
 *
 * 核心功能：
 * - 记录用户对推荐的反馈（👍采纳 📖参考 ❌无关）
 * - 获取用户反馈历史
 * - 获取推荐质量报告
 * - 实时权重调整逻辑
 *
 * 使用场景：
 * 1. 用户点击推荐项上的反馈按钮
 * 2. 管理员查看推荐系统质量仪表板
 * 3. 系统根据反馈调整推荐算法
 *
 * Created: 2025-10-11
 */

import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';

// ============================================================================
// 类型定义
// ============================================================================

interface FeedbackRequest {
  /** 推荐类型 */
  recommendation_type: 'project' | 'task' | 'notebook';
  /** 来源实体类型 */
  source_entity_type: 'project' | 'task' | 'notebook';
  /** 来源实体ID */
  source_entity_id: string;
  /** 推荐实体ID */
  recommended_entity_id: string;
  /** 相似度分数 */
  similarity_score: number;
  /** 反馈类型 */
  feedback_type: 'accepted' | 'referenced' | 'rejected';
  /** 反馈上下文（可选） */
  feedback_context?: {
    position?: number; // 推荐位置（第几个）
    page?: string; // 页面来源
    action?: string; // 用户操作
    [key: string]: unknown;
  };
}

interface FeedbackResponse {
  success: boolean;
  feedback_id: string;
  message: string;
}

interface FeedbackHistoryRequest {
  /** 分页限制 */
  limit?: number;
  /** 分页偏移 */
  offset?: number;
}

interface FeedbackHistoryItem {
  id: string;
  recommendation_type: string;
  source_entity_type: string;
  source_entity_id: string;
  recommended_entity_id: string;
  similarity_score: number;
  feedback_type: string;
  created_at: string;
}

interface QualityReportRequest {
  /** 开始时间（ISO 8601 格式） */
  start_time?: string;
  /** 结束时间（ISO 8601 格式） */
  end_time?: string;
  /** 推荐类型过滤 */
  recommendation_type?: 'project' | 'task' | 'notebook';
}

interface QualityReportItem {
  recommendation_type: string;
  total_recommendations: number;
  total_feedbacks: number;
  accepted_count: number;
  referenced_count: number;
  rejected_count: number;
  acceptance_rate: number;
  reference_rate: number;
  rejection_rate: number;
  avg_similarity_score: number;
}

// ============================================================================
// 配置常量
// ============================================================================

const CONFIG = {
  DEFAULT_HISTORY_LIMIT: 50,
  MAX_HISTORY_LIMIT: 200,
  DEFAULT_REPORT_DAYS: 7,
  MAX_REPORT_DAYS: 90,
} as const;

// ============================================================================
// POST /api/recommendations/feedback - 记录反馈
// ============================================================================

export async function POST(req: NextRequest) {
  try {
    // 1. 验证用户身份
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (!user || authError) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // 2. 解析请求参数
    const body = (await req.json()) as FeedbackRequest;
    const {
      recommendation_type,
      source_entity_type,
      source_entity_id,
      recommended_entity_id,
      similarity_score,
      feedback_type,
      feedback_context = {},
    } = body;

    // 3. 验证参数
    if (
      !recommendation_type ||
      !source_entity_type ||
      !source_entity_id ||
      !recommended_entity_id ||
      typeof similarity_score !== 'number' ||
      !feedback_type
    ) {
      return NextResponse.json(
        { error: '缺少必填参数或参数类型错误' },
        { status: 400 }
      );
    }

    if (
      !['project', 'task', 'notebook'].includes(recommendation_type) ||
      !['project', 'task', 'notebook'].includes(source_entity_type) ||
      !['accepted', 'referenced', 'rejected'].includes(feedback_type)
    ) {
      return NextResponse.json({ error: '参数值无效' }, { status: 400 });
    }

    if (similarity_score < 0 || similarity_score > 1) {
      return NextResponse.json(
        { error: 'similarity_score 必须在 0-1 之间' },
        { status: 400 }
      );
    }

    // 4. 记录反馈
    const { data, error } = await supabase.rpc('record_recommendation_feedback', {
      p_user_id: user.id,
      p_recommendation_type: recommendation_type,
      p_source_entity_type: source_entity_type,
      p_source_entity_id: source_entity_id,
      p_recommended_entity_id: recommended_entity_id,
      p_similarity_score: similarity_score,
      p_feedback_type: feedback_type,
      p_feedback_context: feedback_context,
    });

    if (error) {
      console.error('记录反馈失败:', error);
      return NextResponse.json(
        {
          error: '记录反馈失败',
          details: error.message,
        },
        { status: 500 }
      );
    }

    // 5. 返回成功响应
    const response: FeedbackResponse = {
      success: true,
      feedback_id: data,
      message: getFeedbackMessage(feedback_type),
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('反馈 API 错误:', error);
    return NextResponse.json(
      {
        error: '记录反馈失败',
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

// ============================================================================
// GET /api/recommendations/feedback - 获取反馈历史或质量报告
// ============================================================================

export async function GET(req: NextRequest) {
  try {
    // 1. 验证用户身份
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (!user || authError) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // 2. 解析查询参数
    const { searchParams } = new URL(req.url);
    const action = searchParams.get('action') || 'history';
    // action: 'history' | 'report' | 'dashboard'

    if (action === 'history') {
      // 获取用户反馈历史
      return await getUserFeedbackHistory(supabase, user.id, searchParams);
    } else if (action === 'report') {
      // 获取推荐质量报告
      return await getQualityReport(supabase, searchParams);
    } else if (action === 'dashboard') {
      // 获取实时仪表板数据
      return await getQualityDashboard(supabase);
    } else {
      return NextResponse.json(
        { error: '无效的 action 参数' },
        { status: 400 }
      );
    }
  } catch (error) {
    console.error('反馈 GET API 错误:', error);
    return NextResponse.json(
      {
        error: '获取数据失败',
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

// ============================================================================
// 辅助函数
// ============================================================================

/**
 * 获取用户反馈历史
 */
async function getUserFeedbackHistory(
  supabase: any,
  userId: string,
  searchParams: URLSearchParams
) {
  const limit = Math.min(
    parseInt(searchParams.get('limit') || String(CONFIG.DEFAULT_HISTORY_LIMIT)),
    CONFIG.MAX_HISTORY_LIMIT
  );
  const offset = parseInt(searchParams.get('offset') || '0');

  const { data, error } = await supabase.rpc('get_user_feedback_history', {
    p_user_id: userId,
    p_limit: limit,
    p_offset: offset,
  });

  if (error) {
    console.error('获取反馈历史失败:', error);
    return NextResponse.json(
      {
        error: '获取反馈历史失败',
        details: error.message,
      },
      { status: 500 }
    );
  }

  return NextResponse.json({
    feedbacks: data as FeedbackHistoryItem[],
    total: data.length,
    limit,
    offset,
  });
}

/**
 * 获取推荐质量报告
 */
async function getQualityReport(
  supabase: any,
  searchParams: URLSearchParams
) {
  // 解析时间范围
  const startTime =
    searchParams.get('start_time') ||
    new Date(Date.now() - CONFIG.DEFAULT_REPORT_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const endTime = searchParams.get('end_time') || new Date().toISOString();
  const recommendationType = searchParams.get('recommendation_type') || null;

  // 验证时间范围
  const start = new Date(startTime);
  const end = new Date(endTime);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    return NextResponse.json(
      { error: '无效的时间格式' },
      { status: 400 }
    );
  }

  const daysDiff = (end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000);
  if (daysDiff > CONFIG.MAX_REPORT_DAYS) {
    return NextResponse.json(
      { error: `时间范围不能超过 ${CONFIG.MAX_REPORT_DAYS} 天` },
      { status: 400 }
    );
  }

  const { data, error } = await supabase.rpc('get_recommendation_quality_report', {
    p_start_time: startTime,
    p_end_time: endTime,
    p_recommendation_type: recommendationType,
  });

  if (error) {
    console.error('获取质量报告失败:', error);
    return NextResponse.json(
      {
        error: '获取质量报告失败',
        details: error.message,
      },
      { status: 500 }
    );
  }

  return NextResponse.json({
    report: data as QualityReportItem[],
    time_range: {
      start: startTime,
      end: endTime,
    },
  });
}

/**
 * 获取实时仪表板数据
 */
async function getQualityDashboard(supabase: any) {
  const { data, error } = await supabase
    .from('recommendation_quality_dashboard')
    .select('*');

  if (error) {
    console.error('获取仪表板数据失败:', error);
    return NextResponse.json(
      {
        error: '获取仪表板数据失败',
        details: error.message,
      },
      { status: 500 }
    );
  }

  return NextResponse.json({
    dashboard: data,
    updated_at: new Date().toISOString(),
  });
}

/**
 * 获取反馈消息
 */
function getFeedbackMessage(feedbackType: string): string {
  switch (feedbackType) {
    case 'accepted':
      return '感谢您的反馈！我们会继续为您推荐相关内容。';
    case 'referenced':
      return '感谢您的反馈！我们会优化推荐算法。';
    case 'rejected':
      return '感谢您的反馈！我们会减少类似推荐。';
    default:
      return '感谢您的反馈！';
  }
}

// ============================================================================
// DELETE - 删除反馈（可选功能）
// ============================================================================

export async function DELETE(req: NextRequest) {
  try {
    // 1. 验证用户身份
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (!user || authError) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // 2. 解析参数
    const { searchParams } = new URL(req.url);
    const feedbackId = searchParams.get('id');

    if (!feedbackId) {
      return NextResponse.json(
        { error: '缺少 feedback_id 参数' },
        { status: 400 }
      );
    }

    // 3. 删除反馈
    const { error } = await supabase
      .from('recommendation_feedbacks')
      .delete()
      .eq('id', feedbackId)
      .eq('user_id', user.id);

    if (error) {
      console.error('删除反馈失败:', error);
      return NextResponse.json(
        {
          error: '删除反馈失败',
          details: error.message,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: '反馈已删除',
    });
  } catch (error) {
    console.error('删除反馈 API 错误:', error);
    return NextResponse.json(
      {
        error: '删除反馈失败',
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

// ============================================================================
// OPTIONS - CORS 支持
// ============================================================================

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}
