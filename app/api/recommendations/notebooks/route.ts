/**
 * 笔记本关联推荐 API
 *
 * 核心功能：
 * - 笔记详情页侧边栏显示相关推荐
 * - 推荐类型：相关笔记本、关联项目、关联任务
 * - 支持用户反馈和权重调整
 * - 后台检索，非阻塞式加载
 *
 * 使用场景：
 * 1. 用户打开笔记本详情页，侧边栏自动显示相关推荐
 * 2. 用户编辑笔记本内容时，实时更新推荐
 * 3. 用户点击反馈按钮（👍📖❌）调整推荐权重
 *
 * Created: 2025-10-11
 */

import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { generateEmbedding } from '@/lib/ai/embeddings';

// ============================================================================
// 类型定义
// ============================================================================

interface NotebookRelatedRequest {
  /** 笔记本ID（获取现有笔记本的推荐）或内容（实时推荐） */
  notebook_id?: string;
  /** 笔记本标题（用于实时推荐） */
  title?: string;
  /** 笔记本内容（用于实时推荐） */
  content?: string;
  /** 推荐类型：all（全部）| notebooks（笔记本）| projects（项目）| tasks（任务） */
  recommendation_type?: 'all' | 'notebooks' | 'projects' | 'tasks';
  /** 每种类型的推荐数量限制 */
  limit?: number;
  /** 相似度阈值 */
  similarity_threshold?: number;
  /** 项目组过滤（仅对笔记本推荐有效） */
  project_group_id?: string;
  /** 是否包含已完成任务（仅对任务推荐有效） */
  include_completed?: boolean;
}

interface RelatedNotebook {
  id: string;
  title: string;
  content: string | null;
  type: string | null;
  tags: string[] | null;
  similarity_score: number;
  created_at: string;
  updated_at: string;
  is_template: boolean;
  is_favorite: boolean;
  project_id: string | null;
  task_id: string | null;
  project_group_id: string | null;
  ai_summary: string | null;
  ai_keywords: string[] | null;
}

interface RelatedProject {
  id: string;
  name: string;
  description: string | null;
  status: string;
  priority: string | null;
  progress: number;
  similarity_score: number;
  created_at: string;
  updated_at: string;
  start_date: string | null;
  end_date: string | null;
  task_count: number;
  tags: string[] | null;
}

interface RelatedTask {
  id: string;
  name: string;
  description: string | null;
  status: string;
  priority: string | null;
  similarity_score: number;
  project_id: string | null;
  project_name: string | null;
  assignee_id: string | null;
  assignee_name: string | null;
  created_at: string;
  due_date: string | null;
  tags: string[] | null;
}

interface NotebookRelatedResponse {
  related_notebooks?: RelatedNotebook[];
  related_projects?: RelatedProject[];
  related_tasks?: RelatedTask[];
  query: {
    notebook_id?: string;
    title?: string;
    content?: string;
  };
  total_notebooks?: number;
  total_projects?: number;
  total_tasks?: number;
  generation_time_ms: number;
}

// ============================================================================
// 配置常量
// ============================================================================

const CONFIG = {
  DEFAULT_LIMIT: 5,
  MAX_LIMIT: 20,
  DEFAULT_NOTEBOOK_THRESHOLD: 0.60, // 笔记本推荐阈值
  DEFAULT_PROJECT_THRESHOLD: 0.55, // 项目推荐阈值（稍低）
  DEFAULT_TASK_THRESHOLD: 0.60, // 任务推荐阈值
  MIN_TEXT_LENGTH: 10, // 最小文本长度
  CACHE_TTL: 300, // 缓存时间（秒）
} as const;

// ============================================================================
// 辅助函数：生成推荐原因描述
// ============================================================================

function generateReasonDescription(
  type: 'notebook' | 'project' | 'task',
  similarity: number
): string {
  if (similarity >= 0.85) {
    return type === 'notebook'
      ? '内容高度相关'
      : type === 'project'
        ? '主题高度相关的项目'
        : '高度相关的任务';
  } else if (similarity >= 0.75) {
    return type === 'notebook'
      ? '内容相似'
      : type === 'project'
        ? '相似主题的项目'
        : '相似类型的任务';
  } else if (similarity >= 0.65) {
    return type === 'notebook'
      ? '相关领域'
      : type === 'project'
        ? '相关领域的项目'
        : '相关领域的任务';
  } else {
    return type === 'notebook'
      ? '可能相关'
      : type === 'project'
        ? '可能相关的项目'
        : '可能相关的任务';
  }
}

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
    const body = (await req.json()) as NotebookRelatedRequest;
    const {
      notebook_id,
      title,
      content,
      recommendation_type = 'all',
      limit = CONFIG.DEFAULT_LIMIT,
      similarity_threshold,
      project_group_id,
      include_completed = true,
    } = body;

    // 3. 验证参数
    if (!notebook_id && !title && !content) {
      return NextResponse.json(
        { error: 'notebook_id、title 或 content 至少需要提供一个' },
        { status: 400 }
      );
    }

    if (limit > CONFIG.MAX_LIMIT) {
      return NextResponse.json(
        { error: `limit 不能超过 ${CONFIG.MAX_LIMIT}` },
        { status: 400 }
      );
    }

    // 4. 获取或生成 embedding
    let queryEmbedding: number[];
    let queryText = '';

    if (notebook_id) {
      // 从数据库获取现有笔记本的 embedding
      const { data: notebook, error: notebookError } = await supabase
        .from('notebooks')
        .select('content_embedding_v4, title, content')
        .eq('id', notebook_id)
        .eq('created_by', user.id)
        .single();

      if (notebookError || !notebook) {
        return NextResponse.json(
          { error: '笔记本不存在或无权访问' },
          { status: 404 }
        );
      }

      if (!notebook.content_embedding_v4) {
        // 如果没有 embedding，生成一个
        queryText = `${notebook.title || ''}\n\n${notebook.content || ''}`.trim();
        if (queryText.length < CONFIG.MIN_TEXT_LENGTH) {
          return NextResponse.json(
            { error: '笔记本内容过短，无法生成推荐' },
            { status: 400 }
          );
        }
        const result = await generateEmbedding(queryText);
        queryEmbedding = result.embedding;
      } else {
        queryEmbedding = notebook.content_embedding_v4;
      }
    } else {
      // 实时推荐：根据标题和内容生成 embedding
      queryText = `${title || ''}\n\n${content || ''}`.trim();
      if (queryText.length < CONFIG.MIN_TEXT_LENGTH) {
        return NextResponse.json(
          { error: '内容过短，无法生成推荐' },
          { status: 400 }
        );
      }
      const result = await generateEmbedding(queryText);
      queryEmbedding = result.embedding;
    }

    // 5. 并行执行推荐查询（使用 Promise.allSettled 实现错误隔离）
    const promises: Promise<{
      type: 'notebooks' | 'projects' | 'tasks';
      data: any;
    }>[] = [];
    let relatedNotebooks: RelatedNotebook[] | undefined;
    let relatedProjects: RelatedProject[] | undefined;
    let relatedTasks: RelatedTask[] | undefined;

    // 推荐相关笔记本
    if (recommendation_type === 'all' || recommendation_type === 'notebooks') {
      promises.push(
        Promise.resolve(
          supabase
            .rpc('search_related_notebooks_v4', {
              query_embedding: queryEmbedding, // 直接传递数组，让 Supabase 处理向量类型转换
              user_id: user.id,
              match_threshold:
                similarity_threshold ?? CONFIG.DEFAULT_NOTEBOOK_THRESHOLD,
              match_count: limit,
              exclude_notebook_id: notebook_id || null,
              filter_project_group_id: project_group_id || null,
            })
            .then(({ data, error }) => {
              if (error) throw error;
              return { type: 'notebooks' as const, data };
            })
        )
      );
    }

    // 推荐关联项目
    if (recommendation_type === 'all' || recommendation_type === 'projects') {
      promises.push(
        Promise.resolve(
          supabase
            .rpc('find_related_projects_for_notebook_v4', {
              query_embedding: queryEmbedding, // 直接传递数组
              user_id: user.id,
              match_threshold:
                similarity_threshold ?? CONFIG.DEFAULT_PROJECT_THRESHOLD,
              match_count: limit,
            })
            .then(({ data, error }) => {
              if (error) throw error;
              return { type: 'projects' as const, data };
            })
        )
      );
    }

    // 推荐关联任务
    if (recommendation_type === 'all' || recommendation_type === 'tasks') {
      promises.push(
        Promise.resolve(
          supabase
            .rpc('find_related_tasks_for_notebook_v4', {
              query_embedding: queryEmbedding, // 直接传递数组
              user_id: user.id,
              match_threshold:
                similarity_threshold ?? CONFIG.DEFAULT_TASK_THRESHOLD,
              match_count: limit,
              include_completed,
            })
            .then(({ data, error }) => {
              if (error) throw error;
              return { type: 'tasks' as const, data };
            })
        )
      );
    }

    // 等待所有查询完成（使用 allSettled 实现错误隔离）
    const results = await Promise.allSettled(promises);

    // 处理查询结果
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        const { type, data } = result.value;
        switch (type) {
          case 'notebooks':
            relatedNotebooks = (data || []).map((item: any) => ({
              ...item,
              similarity_score: parseFloat(item.similarity),
            }));
            break;
          case 'projects':
            relatedProjects = (data || []).map((item: any) => ({
              ...item,
              similarity_score: parseFloat(item.similarity),
            }));
            break;
          case 'tasks':
            relatedTasks = (data || []).map((item: any) => ({
              ...item,
              similarity_score: parseFloat(item.similarity),
            }));
            break;
        }
      } else {
        // 记录错误但不中断整体流程
        console.error(
          `推荐查询失败 (query ${index}):`,
          result.reason
        );
      }
    });

    // 6. 构建响应
    const response: NotebookRelatedResponse = {
      ...(relatedNotebooks && { related_notebooks: relatedNotebooks }),
      ...(relatedProjects && { related_projects: relatedProjects }),
      ...(relatedTasks && { related_tasks: relatedTasks }),
      query: {
        notebook_id,
        title,
        content: content ? content.substring(0, 100) + '...' : undefined,
      },
      ...(relatedNotebooks && {
        total_notebooks: relatedNotebooks.length,
      }),
      ...(relatedProjects && { total_projects: relatedProjects.length }),
      ...(relatedTasks && { total_tasks: relatedTasks.length }),
      generation_time_ms: Date.now() - startTime,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('笔记本关联推荐 API 错误:', error);
    return NextResponse.json(
      {
        error: '生成推荐失败',
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

// ============================================================================
// GET 请求支持（通过 URL 参数）
// ============================================================================

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    // 解析查询参数
    const notebook_id = searchParams.get('notebook_id') || undefined;
    const title = searchParams.get('title') || undefined;
    const content = searchParams.get('content') || undefined;
    const recommendation_type = (searchParams.get('type') ||
      'all') as NotebookRelatedRequest['recommendation_type'];
    const limit = searchParams.get('limit')
      ? parseInt(searchParams.get('limit')!, 10)
      : CONFIG.DEFAULT_LIMIT;
    const similarity_threshold = searchParams.get('threshold')
      ? parseFloat(searchParams.get('threshold')!)
      : undefined;
    const project_group_id = searchParams.get('project_group_id') || undefined;
    const include_completed =
      searchParams.get('include_completed') !== 'false';

    // 构建请求体
    const body: NotebookRelatedRequest = {
      notebook_id,
      title,
      content,
      recommendation_type,
      limit,
      similarity_threshold,
      project_group_id,
      include_completed,
    };

    // 转换为 POST 请求并处理
    const jsonReq = new NextRequest(req.url, {
      method: 'POST',
      headers: req.headers,
      body: JSON.stringify(body),
    });

    return await POST(jsonReq);
  } catch (error) {
    console.error('GET 请求处理错误:', error);
    return NextResponse.json(
      {
        error: '请求处理失败',
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

// ============================================================================
// OPTIONS 请求支持（CORS）
// ============================================================================

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}
