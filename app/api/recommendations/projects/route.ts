/**
 * 项目推荐 API
 *
 * 核心功能：
 * - 项目创建时推荐相似历史项目
 * - 基于项目名称和描述的语义相似度
 * - 实时推荐（去抖300ms）
 * - 支持用户反馈
 */

import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { generateEmbedding } from '@/lib/ai/embeddings';

// ============================================================================
// 类型定义
// ============================================================================

interface ProjectRecommendationRequest {
  /** 项目名称 */
  name: string;
  /** 项目描述（可选） */
  description?: string;
  /** 推荐数量限制 */
  limit?: number;
  /** 相似度阈值 */
  similarity_threshold?: number;
  /** 是否包含已归档项目 */
  include_archived?: boolean;
}

interface RecommendedProject {
  id: string;
  name: string;
  description: string | null;
  status: string;
  progress: number;
  similarity_score: number;
  reason: string;
  created_at: string;
  updated_at: string;
  metadata: {
    task_count?: number;
    member_count?: number;
    priority?: string;
    tags?: string[];
  };
}

interface ProjectRecommendationResponse {
  recommendations: RecommendedProject[];
  query: {
    name: string;
    description?: string;
  };
  total: number;
  generation_time_ms: number;
}

// ============================================================================
// 配置常量
// ============================================================================

const CONFIG = {
  DEFAULT_LIMIT: 5,
  MAX_LIMIT: 20,
  DEFAULT_SIMILARITY_THRESHOLD: 0.65,
  MIN_TEXT_LENGTH: 3,
} as const;

// ============================================================================
// 主处理函数
// ============================================================================

export async function POST(req: NextRequest) {
  const startTime = Date.now();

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
    const body = (await req.json()) as ProjectRecommendationRequest;
    const {
      name,
      description,
      limit = CONFIG.DEFAULT_LIMIT,
      similarity_threshold = CONFIG.DEFAULT_SIMILARITY_THRESHOLD,
      include_archived = false,
    } = body;

    // 3. 验证参数
    if (!name || name.trim().length < CONFIG.MIN_TEXT_LENGTH) {
      return NextResponse.json(
        { error: 'Project name is required (min 3 characters)' },
        { status: 400 }
      );
    }

    if (limit > CONFIG.MAX_LIMIT) {
      return NextResponse.json(
        { error: `Limit cannot exceed ${CONFIG.MAX_LIMIT}` },
        { status: 400 }
      );
    }

    // 4. 构建查询文本（名称 + 描述）
    const queryText = description
      ? `${name}\n${description}`
      : name;

    console.log(`[Project Recommendation] Generating embedding for: "${name}"`);

    // 5. 生成查询向量
    const embeddingResult = await generateEmbedding(queryText, {
      textType: 'query',
    });

    // 6. 查询相似项目
    const recommendations = await findSimilarProjects(
      supabase,
      user.id,
      embeddingResult.embedding,
      {
        limit,
        similarity_threshold,
        include_archived,
      }
    );

    // 7. 增强推荐结果（添加推荐理由）
    const enrichedRecommendations = recommendations.map((project) =>
      enrichRecommendation(project, name, description)
    );

    const totalTime = Date.now() - startTime;

    console.log(
      `[Project Recommendation] Found ${enrichedRecommendations.length} recommendations in ${totalTime}ms`
    );

    return NextResponse.json<ProjectRecommendationResponse>({
      recommendations: enrichedRecommendations,
      query: { name, description },
      total: enrichedRecommendations.length,
      generation_time_ms: totalTime,
    });
  } catch (error) {
    console.error('[Project Recommendation] Error:', error);

    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

// ============================================================================
// 核心查询函数
// ============================================================================

/**
 * 查询相似项目
 */
async function findSimilarProjects(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  queryEmbedding: number[],
  options: {
    limit: number;
    similarity_threshold: number;
    include_archived: boolean;
  }
): Promise<RecommendedProject[]> {
  try {
    // 调用数据库函数进行向量搜索
    const { data, error } = await supabase.rpc('search_similar_projects_v4', {
      query_embedding: queryEmbedding as unknown as string, // pgvector 类型转换
      user_id: userId,
      match_threshold: options.similarity_threshold,
      match_count: options.limit,
      include_archived: options.include_archived,
    });

    if (error) {
      console.error('[Find Similar Projects] Database error:', error);
      throw new Error(`Failed to search projects: ${getErrorMessage(error)}`);
    }

    if (!data || data.length === 0) {
      console.log('[Find Similar Projects] No similar projects found');
      return [];
    }

    // 转换为推荐结果格式
    return data.map(
      (item: {
        id: string;
        name: string;
        description: string | null;
        status: string;
        progress: number;
        similarity: number;
        created_at: string;
        updated_at: string;
        task_count?: number;
        member_count?: number;
        priority?: string;
        tags?: string[];
      }) => ({
        id: item.id,
        name: item.name,
        description: item.description,
        status: item.status,
        progress: item.progress,
        similarity_score: Math.round(item.similarity * 1000) / 1000,
        reason: '', // 后续填充
        created_at: item.created_at,
        updated_at: item.updated_at,
        metadata: {
          task_count: item.task_count,
          member_count: item.member_count,
          priority: item.priority,
          tags: item.tags,
        },
      })
    );
  } catch (error) {
    console.error('[Find Similar Projects] Unexpected error:', error);
    throw error;
  }
}

/**
 * 增强推荐结果，添加推荐理由
 */
function enrichRecommendation(
  project: RecommendedProject,
  queryName: string,
  queryDescription?: string
): RecommendedProject {
  const reasons: string[] = [];

  // 1. 相似度分析
  if (project.similarity_score > 0.85) {
    reasons.push('高度相似的项目名称和目标');
  } else if (project.similarity_score > 0.75) {
    reasons.push('相似的项目主题');
  } else if (project.similarity_score > 0.65) {
    reasons.push('相关的项目领域');
  }

  // 2. 状态和进度
  if (project.status === 'completed' && project.progress === 100) {
    reasons.push('成功完成的项目，可参考经验');
  } else if (project.status === 'in_progress') {
    reasons.push('正在进行中，可借鉴当前做法');
  }

  // 3. 任务规模
  const taskCount = project.metadata.task_count || 0;
  if (taskCount > 20) {
    reasons.push('包含丰富的任务经验');
  } else if (taskCount > 10) {
    reasons.push('有一定的任务积累');
  }

  // 4. 优先级
  if (project.metadata.priority === 'high') {
    reasons.push('高优先级项目');
  }

  // 5. 标签匹配
  if (project.metadata.tags && project.metadata.tags.length > 0) {
    reasons.push(`包含 ${project.metadata.tags.length} 个相关标签`);
  }

  return {
    ...project,
    reason: reasons.join('；') || '相似项目',
  };
}

// ============================================================================
// GET 请求支持（简化版）
// ============================================================================

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;
    const name = searchParams.get('name');

    if (!name) {
      return NextResponse.json(
        { error: 'Missing required parameter: name' },
        { status: 400 }
      );
    }

    const description = searchParams.get('description') || undefined;
    const limit = parseInt(searchParams.get('limit') || String(CONFIG.DEFAULT_LIMIT));

    // 转发到 POST 处理
    return POST(
      new NextRequest(req.url, {
        method: 'POST',
        headers: req.headers,
        body: JSON.stringify({ name, description, limit }),
      })
    );
  } catch (error) {
    console.error('[Project Recommendation GET] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
