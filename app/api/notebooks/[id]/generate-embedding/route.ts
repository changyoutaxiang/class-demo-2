import { logger } from '@/lib/utils/logger';
import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { 
  generateEmbedding, 
  computeContentHash,
  shouldRegenerateEmbedding,
  estimateTokenCount,
  estimateEmbeddingCost,
} from '@/lib/ai/embeddings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60; // 最长60秒

interface GenerateEmbeddingBody {
  force?: boolean;
}

/**
 * POST /api/notebooks/[id]/generate-embedding
 * 
 * 为指定笔记生成向量嵌入
 * 
 * 请求体:
 * - force: boolean (可选) - 是否强制重新生成，忽略缓存
 * 
 * 响应:
 * - success: boolean
 * - embedding_generated: boolean
 * - skipped_reason?: string
 * - dimensions: number
 * - token_usage: number
 * - cost_usd: number
 * - execution_time_ms: number
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const startTime = Date.now();
  
  try {
    const { id } = await context.params;
    const body = await request.json() as GenerateEmbeddingBody;
    const { force = false } = body;

    // 创建 Supabase 客户端（用户权限）
    const supabase = await createClient();

    // 验证用户身份
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: '未授权访问' },
        { status: 401 }
      );
    }

    // 获取笔记（验证权限）
    const { data: notebook, error: fetchError } = await supabase
      .from('notebooks')
      .select('id, title, content, content_hash, embedding_generated_at, user_id')
      .eq('id', id)
      .single();

    if (fetchError || !notebook) {
      return NextResponse.json(
        { error: '笔记不存在' },
        { status: 404 }
      );
    }

    // 验证用户权限（只能生成自己的笔记）
    if (notebook.user_id !== user.id) {
      return NextResponse.json(
        { error: '无权限操作此笔记' },
        { status: 403 }
      );
    }

    // 检查内容
    const title = notebook.title || '未命名笔记';
    const content = notebook.content || '';
    const text = `${title}\n\n${content}`;

    if (text.trim().length < 10) {
      return NextResponse.json(
        { 
          error: '内容太短，无法生成嵌入（至少需要 10 个字符）',
          success: false,
        },
        { status: 400 }
      );
    }

    // 计算当前内容的哈希
    const currentHash = computeContentHash(text);

    // 检查是否需要重新生成
    if (!force) {
      const needsRegeneration = shouldRegenerateEmbedding(
        currentHash,
        notebook.content_hash,
        notebook.embedding_generated_at
      );

      if (!needsRegeneration) {
        const executionTime = Date.now() - startTime;
        return NextResponse.json({
          success: true,
          embedding_generated: false,
          skipped_reason: '内容未变化，使用缓存的嵌入',
          execution_time_ms: executionTime,
        });
      }
    }

    // 估算成本 (使用 V4 模型)
    const estimatedTokens = estimateTokenCount(text);
    const estimatedCost = estimateEmbeddingCost(estimatedTokens, 'v4');

    logger.info(`[Embedding API] Generating for notebook ${id}`);
    logger.info(`[Embedding API] Text length: ${text.length} chars`);
    logger.info(`[Embedding API] Estimated tokens: ${estimatedTokens}`);
    logger.info(`[Embedding API] Estimated cost: $${estimatedCost.toFixed(6)}`);

    // 生成嵌入 (自动使用 DashScope V4 模型)
    const embeddingResult = await generateEmbedding(text, {
      model: 'v4', // 使用阿里云 V4 模型 (1024 维)
    });

    // 更新数据库 - 统一使用 V4 字段
    const updateData: any = {
      content_hash: currentHash,
      embedding_generated_at: new Date().toISOString(),
    };

    // 根据返回的维度决定存储字段
    if (embeddingResult.dimensions === 1024) {
      updateData.content_embedding_v4 = embeddingResult.embedding;
    } else if (embeddingResult.dimensions === 3072) {
      updateData.content_embedding_v2 = embeddingResult.embedding;
    } else {
      updateData.content_embedding = embeddingResult.embedding;
    }

    // 更新数据库
    const { error: updateError } = await supabase
      .from('notebooks')
      .update(updateData)
      .eq('id', id);

    if (updateError) {
      logger.error('[Embedding API] Update failed:', updateError);
      return NextResponse.json(
        { 
          error: '保存嵌入失败',
          details: updateError.message,
          success: false,
        },
        { status: 500 }
      );
    }

    // 记录到迁移日志
    if (embeddingResult.dimensions === 1024 || embeddingResult.dimensions === 3072) {
      await supabase
        .from('embedding_migration_log')
        .upsert({
          notebook_id: id,
          old_dimension: 1536,
          new_dimension: embeddingResult.dimensions,
          migration_time_ms: Date.now() - startTime,
          token_usage: embeddingResult.token_usage,
          success: true,
        }, {
          onConflict: 'notebook_id',
        });
    }

    const executionTime = Date.now() - startTime;

    logger.info(`[Embedding API] Success in ${executionTime}ms`);
    logger.info(`[Embedding API] Dimensions: ${embeddingResult.dimensions}`);
    logger.info(`[Embedding API] Tokens used: ${embeddingResult.token_usage}`);

    return NextResponse.json({
      success: true,
      embedding_generated: true,
      dimensions: embeddingResult.dimensions,
      model: embeddingResult.model,
      token_usage: embeddingResult.token_usage,
      cost_usd: estimateEmbeddingCost(embeddingResult.token_usage, 'v4'),
      execution_time_ms: executionTime,
      using_v4: embeddingResult.dimensions === 1024,
    });

  } catch (error: any) {
    const executionTime = Date.now() - startTime;
    logger.error('[Embedding API] Error:', error);

    // 记录错误到迁移日志
    try {
      const { id } = await context.params;
      const supabaseForLog = await createClient();
      await supabaseForLog
        .from('embedding_migration_log')
        .upsert({
          notebook_id: id,
          success: false,
          error_message: getErrorMessage(error),
        }, {
          onConflict: 'notebook_id',
        });
    } catch (logError) {
      // 忽略日志错误
    }

    return NextResponse.json(
      {
        error: getErrorMessage(error) || '生成嵌入失败',
        success: false,
        execution_time_ms: executionTime,
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/notebooks/[id]/generate-embedding
 * 
 * 获取嵌入生成状态
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();

    // 验证用户身份
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: '未授权访问' },
        { status: 401 }
      );
    }

    // 获取笔记信息
    const { data: notebook, error: fetchError } = await supabase
      .from('notebooks')
      .select('id, content_embedding, content_embedding_v2, embedding_generated_at, content_hash')
      .eq('id', id)
      .single();

    if (fetchError || !notebook) {
      return NextResponse.json(
        { error: '笔记不存在' },
        { status: 404 }
      );
    }

    // 检查向量维度
    let dimension = 0;
    let hasEmbedding = false;

    if (notebook.content_embedding_v2) {
      dimension = 3072;
      hasEmbedding = true;
    } else if (notebook.content_embedding) {
      dimension = 1536;
      hasEmbedding = true;
    }

    // 获取迁移日志
    const { data: migrationLog } = await supabase
      .from('embedding_migration_log')
      .select('*')
      .eq('notebook_id', id)
      .single();

    return NextResponse.json({
      has_embedding: hasEmbedding,
      dimension,
      generated_at: notebook.embedding_generated_at,
      content_hash: notebook.content_hash,
      migration_log: migrationLog || null,
    });

  } catch (error: any) {
    logger.error('[Embedding API GET] Error:', error);
    return NextResponse.json(
      { error: getErrorMessage(error) || '获取状态失败' },
      { status: 500 }
    );
  }
}
