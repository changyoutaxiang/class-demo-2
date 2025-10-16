import { createClient } from '@/lib/supabase/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { DashScopeClient } from '@/lib/ai/dashscope-client';
import { NextRequest, NextResponse } from 'next/server';

/**
 * POST /api/embeddings/generate
 *
 * 批量生成 embeddings（用于项目、任务、笔记本）
 *
 * Request Body:
 * {
 *   entityType: 'projects' | 'tasks' | 'notebooks',
 *   limit?: number,          // 每次处理数量（默认 50）
 *   forceRegenerate?: boolean // 强制重新生成（默认 false）
 * }
 *
 * Response:
 * {
 *   success: true,
 *   processed: number,
 *   skipped: number,
 *   errors: string[],
 *   stats: { ... }
 * }
 */
export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();

    // 认证检查
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { entityType, limit = 50, forceRegenerate = false } = body;

    if (!['projects', 'tasks', 'notebooks'].includes(entityType)) {
      return NextResponse.json(
        { error: 'Invalid entityType. Must be projects, tasks, or notebooks' },
        { status: 400 }
      );
    }

    const dashScope = new DashScopeClient();
    const stats = {
      processed: 0,
      skipped: 0,
      errors: [] as string[],
    };

    if (entityType === 'projects') {
      await generateProjectEmbeddings(supabase, user.id, dashScope, limit, forceRegenerate, stats);
    } else if (entityType === 'tasks') {
      await generateTaskEmbeddings(supabase, user.id, dashScope, limit, forceRegenerate, stats);
    } else if (entityType === 'notebooks') {
      await generateNotebookEmbeddings(
        supabase,
        user.id,
        dashScope,
        limit,
        forceRegenerate,
        stats
      );
    }

    return NextResponse.json({
      success: true,
      processed: stats.processed,
      skipped: stats.skipped,
      errors: stats.errors,
      stats,
    });
  } catch (error) {
    console.error('Generate embeddings error:', error);
    return NextResponse.json(
      { error: 'Failed to generate embeddings', details: (error as Error).message },
      { status: 500 }
    );
  }
}

/**
 * 生成项目 embeddings
 */
async function generateProjectEmbeddings(
  supabase: any,
  userId: string,
  dashScope: DashScopeClient,
  limit: number,
  forceRegenerate: boolean,
  stats: { processed: number; skipped: number; errors: string[] }
) {
  // 查询需要生成 embedding 的项目
  let query = supabase
    .from('projects')
    .select('id, name, description')
    .eq('created_by', userId)
    .neq('status', 'deleted')
    .not('description', 'is', null)
    .limit(limit);

  if (!forceRegenerate) {
    query = query.is('description_embedding_v4', null);
  }

  const { data: projects, error } = await query;

  if (error) {
    throw error;
  }

  if (!projects || projects.length === 0) {
    return;
  }

  // 批量生成 embeddings
  for (const project of projects) {
    try {
      // 跳过空描述
      if (!project.description || project.description.trim().length < 10) {
        stats.skipped++;
        continue;
      }

      // 合并名称和描述作为文本
      const text = `${project.name}\n\n${project.description}`;
      const hash = DashScopeClient.calculateHash(text);

      // 生成 embedding
      const embedding = await dashScope.generateEmbedding(text, 'document');

      // 更新数据库
      const { error: updateError } = await supabase
        .from('projects')
        .update({
          description_embedding_v4: JSON.stringify(embedding),
          embedding_generated_at: new Date().toISOString(),
          embedding_hash: hash,
        })
        .eq('id', project.id);

      if (updateError) {
        stats.errors.push(`Project ${project.id}: ${updateError.message}`);
      } else {
        stats.processed++;
      }
    } catch (error) {
      stats.errors.push(`Project ${project.id}: ${(error as Error).message}`);
    }
  }
}

/**
 * 生成任务 embeddings
 */
async function generateTaskEmbeddings(
  supabase: any,
  userId: string,
  dashScope: DashScopeClient,
  limit: number,
  forceRegenerate: boolean,
  stats: { processed: number; skipped: number; errors: string[] }
) {
  // 查询需要生成 embedding 的任务
  let query = supabase
    .from('tasks')
    .select('id, name, description')
    .eq('created_by', userId)
    .neq('status', 'deleted')
    .not('description', 'is', null)
    .limit(limit);

  if (!forceRegenerate) {
    query = query.is('description_embedding_v4', null);
  }

  const { data: tasks, error } = await query;

  if (error) {
    throw error;
  }

  if (!tasks || tasks.length === 0) {
    return;
  }

  // 批量生成 embeddings
  for (const task of tasks) {
    try {
      // 跳过空描述
      if (!task.description || task.description.trim().length < 10) {
        stats.skipped++;
        continue;
      }

      // 合并名称和描述作为文本
      const text = `${task.name}\n\n${task.description}`;
      const hash = DashScopeClient.calculateHash(text);

      // 生成 embedding
      const embedding = await dashScope.generateEmbedding(text, 'document');

      // 更新数据库
      const { error: updateError } = await supabase
        .from('tasks')
        .update({
          description_embedding_v4: JSON.stringify(embedding),
          embedding_generated_at: new Date().toISOString(),
          embedding_hash: hash,
        })
        .eq('id', task.id);

      if (updateError) {
        stats.errors.push(`Task ${task.id}: ${updateError.message}`);
      } else {
        stats.processed++;
      }
    } catch (error) {
      stats.errors.push(`Task ${task.id}: ${(error as Error).message}`);
    }
  }
}

/**
 * 生成笔记本 embeddings
 */
async function generateNotebookEmbeddings(
  supabase: any,
  userId: string,
  dashScope: DashScopeClient,
  limit: number,
  forceRegenerate: boolean,
  stats: { processed: number; skipped: number; errors: string[] }
) {
  // 查询需要生成 embedding 的笔记本
  let query = supabase
    .from('notebooks')
    .select('id, title, content')
    .eq('created_by', userId)
    .eq('is_archived', false)
    .eq('is_template', false)
    .not('content', 'is', null)
    .limit(limit);

  if (!forceRegenerate) {
    query = query.is('content_embedding_v4', null);
  }

  const { data: notebooks, error } = await query;

  if (error) {
    throw error;
  }

  if (!notebooks || notebooks.length === 0) {
    return;
  }

  // 批量生成 embeddings
  for (const notebook of notebooks) {
    try {
      // 跳过空内容
      if (!notebook.content || notebook.content.trim().length < 10) {
        stats.skipped++;
        continue;
      }

      // 合并标题和内容作为文本（限制长度避免超出限制）
      const text = `${notebook.title}\n\n${notebook.content.substring(0, 5000)}`;
      const hash = DashScopeClient.calculateHash(text);

      // 生成 embedding
      const embedding = await dashScope.generateEmbedding(text, 'document');

      // 更新数据库
      const { error: updateError } = await supabase
        .from('notebooks')
        .update({
          content_embedding_v4: JSON.stringify(embedding),
          embedding_generated_at: new Date().toISOString(),
          embedding_hash: hash,
        })
        .eq('id', notebook.id);

      if (updateError) {
        stats.errors.push(`Notebook ${notebook.id}: ${updateError.message}`);
      } else {
        stats.processed++;
      }
    } catch (error) {
      stats.errors.push(`Notebook ${notebook.id}: ${(error as Error).message}`);
    }
  }
}
