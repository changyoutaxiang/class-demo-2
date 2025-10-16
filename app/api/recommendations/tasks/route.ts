/**
 * 任务推荐 API
 *
 * 核心功能：
 * - 任务创建时推荐相关解决方案
 * - 基于任务标题和描述的语义相似度
 * - 推荐相似任务的处理方法
 * - 推荐合适的负责人（基于历史）
 */

import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { generateEmbedding } from '@/lib/ai/embeddings';

// ============================================================================
// 类型定义
// ============================================================================

interface TaskRecommendationRequest {
  /** 任务标题 */
  title: string;
  /** 任务描述（可选） */
  description?: string;
  /** 所属项目 ID（可选） */
  project_id?: string;
  /** 推荐数量限制 */
  limit?: number;
  /** 相似度阈值 */
  similarity_threshold?: number;
  /** 推荐类型 */
  recommendation_type?: 'similar_tasks' | 'assignees' | 'all';
}

interface RecommendedTask {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  similarity_score: number;
  reason: string;
  solution?: string;
  assignee?: {
    id: string;
    name: string;
    avatar_url?: string;
  };
  project?: {
    id: string;
    name: string;
  };
  created_at: string;
  completed_at?: string;
  metadata: {
    time_spent?: number;
    subtask_count?: number;
    tags?: string[];
  };
}

interface RecommendedAssignee {
  user_id: string;
  name: string;
  email: string;
  avatar_url?: string;
  relevance_score: number;
  reason: string;
  stats: {
    similar_tasks_completed: number;
    avg_completion_time_days: number;
    success_rate: number;
  };
}

interface TaskRecommendationResponse {
  similar_tasks?: RecommendedTask[];
  recommended_assignees?: RecommendedAssignee[];
  query: {
    title: string;
    description?: string;
    project_id?: string;
  };
  total_tasks?: number;
  total_assignees?: number;
  generation_time_ms: number;
}

// ============================================================================
// 配置常量
// ============================================================================

const CONFIG = {
  DEFAULT_LIMIT: 5,
  MAX_LIMIT: 20,
  DEFAULT_SIMILARITY_THRESHOLD: 0.60,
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
    const body = (await req.json()) as TaskRecommendationRequest;
    const {
      title,
      description,
      project_id,
      limit = CONFIG.DEFAULT_LIMIT,
      similarity_threshold = CONFIG.DEFAULT_SIMILARITY_THRESHOLD,
      recommendation_type = 'all',
    } = body;

    // 3. 验证参数
    if (!title || title.trim().length < CONFIG.MIN_TEXT_LENGTH) {
      return NextResponse.json(
        { error: 'Task title is required (min 3 characters)' },
        { status: 400 }
      );
    }

    if (limit > CONFIG.MAX_LIMIT) {
      return NextResponse.json(
        { error: `Limit cannot exceed ${CONFIG.MAX_LIMIT}` },
        { status: 400 }
      );
    }

    // 4. 构建查询文本
    const queryText = description ? `${title}\n${description}` : title;

    console.log(`[Task Recommendation] Generating embedding for: "${title}"`);

    // 5. 生成查询向量
    const embeddingResult = await generateEmbedding(queryText, {
      textType: 'query',
    });

    // 6. 并行查询推荐
    const response: TaskRecommendationResponse = {
      query: { title, description, project_id },
      generation_time_ms: 0,
    };

    const promises: Promise<void>[] = [];

    // 推荐相似任务
    if (recommendation_type === 'similar_tasks' || recommendation_type === 'all') {
      promises.push(
        findSimilarTasks(supabase, user.id, embeddingResult.embedding, {
          limit,
          similarity_threshold,
          project_id,
        }).then((tasks) => {
          response.similar_tasks = tasks.map((task) =>
            enrichTaskRecommendation(task, title, description)
          );
          response.total_tasks = tasks.length;
        })
      );
    }

    // 推荐负责人
    if (recommendation_type === 'assignees' || recommendation_type === 'all') {
      promises.push(
        recommendAssignees(supabase, user.id, embeddingResult.embedding, {
          limit: Math.min(limit, 10),
          project_id,
        }).then((assignees) => {
          response.recommended_assignees = assignees;
          response.total_assignees = assignees.length;
        })
      );
    }

    await Promise.all(promises);

    const totalTime = Date.now() - startTime;
    response.generation_time_ms = totalTime;

    console.log(
      `[Task Recommendation] Completed in ${totalTime}ms: ${response.total_tasks || 0} tasks, ${response.total_assignees || 0} assignees`
    );

    return NextResponse.json<TaskRecommendationResponse>(response);
  } catch (error) {
    console.error('[Task Recommendation] Error:', error);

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
// 相似任务查询
// ============================================================================

/**
 * 查询相似任务
 */
async function findSimilarTasks(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  queryEmbedding: number[],
  options: {
    limit: number;
    similarity_threshold: number;
    project_id?: string;
  }
): Promise<RecommendedTask[]> {
  try {
    const { data, error } = await supabase.rpc('search_similar_tasks_v4', {
      query_embedding: queryEmbedding as unknown as string,
      user_id: userId,
      match_threshold: options.similarity_threshold,
      match_count: options.limit,
      filter_project_id: options.project_id || null,
      include_completed: true,
    });

    if (error) {
      console.error('[Find Similar Tasks] Database error:', error);
      throw new Error(`Failed to search tasks: ${getErrorMessage(error)}`);
    }

    if (!data || data.length === 0) {
      console.log('[Find Similar Tasks] No similar tasks found');
      return [];
    }

    return data.map(
      (item: {
        id: string;
        title: string;
        description: string | null;
        status: string;
        priority: string;
        similarity: number;
        solution: string | null;
        assignee_id: string | null;
        assignee_name: string | null;
        assignee_avatar: string | null;
        project_id: string | null;
        project_name: string | null;
        created_at: string;
        completed_at: string | null;
        time_spent: number | null;
        subtask_count: number;
        tags: string[];
      }) => ({
        id: item.id,
        title: item.title,
        description: item.description,
        status: item.status,
        priority: item.priority,
        similarity_score: Math.round(item.similarity * 1000) / 1000,
        reason: '',
        solution: item.solution || undefined,
        assignee: item.assignee_id
          ? {
              id: item.assignee_id,
              name: item.assignee_name || 'Unknown',
              avatar_url: item.assignee_avatar || undefined,
            }
          : undefined,
        project: item.project_id
          ? {
              id: item.project_id,
              name: item.project_name || 'Unknown',
            }
          : undefined,
        created_at: item.created_at,
        completed_at: item.completed_at || undefined,
        metadata: {
          time_spent: item.time_spent || undefined,
          subtask_count: item.subtask_count,
          tags: item.tags,
        },
      })
    );
  } catch (error) {
    console.error('[Find Similar Tasks] Unexpected error:', error);
    throw error;
  }
}

/**
 * 推荐负责人
 */
async function recommendAssignees(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  queryEmbedding: number[],
  options: {
    limit: number;
    project_id?: string;
  }
): Promise<RecommendedAssignee[]> {
  try {
    const { data, error } = await supabase.rpc('recommend_task_assignees_v4', {
      query_embedding: queryEmbedding as unknown as string,
      user_id: userId,
      match_count: options.limit,
      filter_project_id: options.project_id || null,
    });

    if (error) {
      console.error('[Recommend Assignees] Database error:', error);
      throw new Error(`Failed to recommend assignees: ${getErrorMessage(error)}`);
    }

    if (!data || data.length === 0) {
      console.log('[Recommend Assignees] No assignees found');
      return [];
    }

    return data.map(
      (item: {
        assignee_id: string;
        name: string;
        email: string;
        avatar_url: string | null;
        relevance_score: number;
        similar_tasks_completed: number;
        avg_completion_time_days: number;
        success_rate: number;
      }) => ({
        user_id: item.assignee_id,
        name: item.name,
        email: item.email,
        avatar_url: item.avatar_url || undefined,
        relevance_score: Math.round(item.relevance_score * 1000) / 1000,
        reason: generateAssigneeReason(item),
        stats: {
          similar_tasks_completed: item.similar_tasks_completed,
          avg_completion_time_days: Math.round(item.avg_completion_time_days * 10) / 10,
          success_rate: Math.round(item.success_rate * 100) / 100,
        },
      })
    );
  } catch (error) {
    console.error('[Recommend Assignees] Unexpected error:', error);
    // 不抛出错误，返回空数组
    return [];
  }
}

// ============================================================================
// 推荐增强
// ============================================================================

/**
 * 增强任务推荐结果
 */
function enrichTaskRecommendation(
  task: RecommendedTask,
  queryTitle: string,
  queryDescription?: string
): RecommendedTask {
  const reasons: string[] = [];

  // 1. 相似度分析
  if (task.similarity_score > 0.85) {
    reasons.push('高度相似的任务');
  } else if (task.similarity_score > 0.75) {
    reasons.push('相似的任务类型');
  } else if (task.similarity_score > 0.65) {
    reasons.push('相关的任务领域');
  } else {
    reasons.push('可能相关的任务');
  }

  // 2. 状态和完成情况
  if (task.status === 'done' && task.completed_at) {
    reasons.push('已成功完成');
    if (task.solution) {
      reasons.push('包含解决方案');
    }
  } else if (task.status === 'in_progress') {
    reasons.push('正在进行中');
  }

  // 3. 优先级
  if (task.priority === 'high' || task.priority === 'urgent') {
    reasons.push('高优先级任务');
  }

  // 4. 子任务数量
  const subtaskCount = task.metadata.subtask_count || 0;
  if (subtaskCount > 5) {
    reasons.push(`包含 ${subtaskCount} 个子任务`);
  }

  // 5. 完成时间
  if (task.metadata.time_spent) {
    const days = Math.round(task.metadata.time_spent / (24 * 60 * 60 * 1000));
    if (days > 0) {
      reasons.push(`耗时 ${days} 天完成`);
    }
  }

  return {
    ...task,
    reason: reasons.join('；'),
  };
}

/**
 * 生成负责人推荐理由
 */
function generateAssigneeReason(assignee: {
  similar_tasks_completed: number;
  avg_completion_time_days: number;
  success_rate: number;
}): string {
  const reasons: string[] = [];

  // 完成相似任务数量
  if (assignee.similar_tasks_completed > 10) {
    reasons.push(`完成 ${assignee.similar_tasks_completed} 个相似任务`);
  } else if (assignee.similar_tasks_completed > 5) {
    reasons.push(`有 ${assignee.similar_tasks_completed} 个相似任务经验`);
  } else if (assignee.similar_tasks_completed > 0) {
    reasons.push(`完成过相似任务`);
  }

  // 成功率
  if (assignee.success_rate >= 0.9) {
    reasons.push('高成功率（90%+）');
  } else if (assignee.success_rate >= 0.75) {
    reasons.push('良好成功率');
  }

  // 平均完成时间
  if (assignee.avg_completion_time_days <= 3) {
    reasons.push('快速完成');
  } else if (assignee.avg_completion_time_days <= 7) {
    reasons.push('正常完成速度');
  }

  return reasons.join('；') || '有相关经验';
}

// ============================================================================
// GET 请求支持
// ============================================================================

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;
    const title = searchParams.get('title');

    if (!title) {
      return NextResponse.json(
        { error: 'Missing required parameter: title' },
        { status: 400 }
      );
    }

    const description = searchParams.get('description') || undefined;
    const project_id = searchParams.get('project_id') || undefined;
    const limit = parseInt(searchParams.get('limit') || String(CONFIG.DEFAULT_LIMIT));
    const recommendation_type = (searchParams.get('type') as any) || 'all';

    return POST(
      new NextRequest(req.url, {
        method: 'POST',
        headers: req.headers,
        body: JSON.stringify({
          title,
          description,
          project_id,
          limit,
          recommendation_type,
        }),
      })
    );
  } catch (error) {
    console.error('[Task Recommendation GET] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
