import { logger } from '@/lib/utils/logger';
/**
 * 向量队列处理器核心模块
 *
 * 功能:
 * 1. 从 embedding_jobs 表获取待处理任务
 * 2. 调用 embeddings API 生成向量
 * 3. 将向量存储到业务表 (notebooks/projects/tasks)
 * 4. 更新任务状态 (completed/failed)
 *
 * 性能优化:
 * - 使用 RPC 函数 get_next_embedding_job() 避免并发冲突
 * - 支持批量处理和并发控制
 * - 自动重试机制 (最多3次)
 * - 详细的性能日志和错误追踪
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import { generateEmbedding } from '@/lib/ai/embeddings';
import type { EmbeddingResult } from '@/lib/ai/types/embedding.types';

// ============================================================================
// 类型定义
// ============================================================================

export type EntityType = 'notebook' | 'project' | 'task';

export interface EmbeddingJob {
  job_id: string;
  entity_type: EntityType;
  entity_id: string;
  content: string;
  priority: number;
}

export interface ProcessResult {
  success: boolean;
  jobId: string;
  entityType: EntityType;
  entityId: string;
  processingTime?: number;
  error?: string;
}

export interface BatchProcessResult {
  total: number;
  success: number;
  failed: number;
  results: ProcessResult[];
  totalTime: number;
}

// ============================================================================
// 核心处理函数
// ============================================================================

/**
 * 处理单个向量生成任务
 *
 * @param supabase - Supabase 客户端 (必须使用 Service Role)
 * @param job - 任务数据
 * @param userId - 用户ID (用于RPC函数调用)
 * @returns 处理结果
 */
export async function processEmbeddingJob(
  supabase: SupabaseClient,
  job: EmbeddingJob,
  userId: string
): Promise<ProcessResult> {
  const startTime = Date.now();

  try {
    logger.info(`[Processor] 开始处理:`, {
      type: job.entity_type,
      id: job.entity_id.slice(0, 8),
      priority: job.priority,
      contentLength: job.content.length,
    });

    // 1. 生成向量
    const embeddingResult: EmbeddingResult = await generateEmbedding(job.content, {
      provider: 'dashscope', // 使用 DashScope (快速、廉价)
      textType: 'document',
    });

    logger.info(`[Processor] 向量生成成功:`, {
      model: embeddingResult.model,
      dimensions: embeddingResult.dimensions,
      tokens: embeddingResult.token_usage,
    });

    // 2. 确定业务表名 (notebook → notebooks, project → projects, task → tasks)
    const tableName = getTableName(job.entity_type);

    // 3. 更新业务表的向量字段
    const { error: updateError } = await supabase
      .from(tableName)
      .update({ content_embedding_v4: embeddingResult.embedding })
      .eq('id', job.entity_id);

    if (updateError) {
      throw new Error(`更新 ${tableName} 表失败: ${updateError.message}`);
    }

    logger.info(`[Processor] 向量存储成功:`, {
      table: tableName,
      id: job.entity_id.slice(0, 8),
    });

    // 4. 标记任务完成
    const processingTime = Date.now() - startTime;
    const { error: completeError } = await supabase.rpc('complete_embedding_job', {
      p_job_id: job.job_id,
      p_processing_time_ms: processingTime,
      p_user_id: userId, // Service Role 需要显式传递用户ID
    });

    if (completeError) {
      logger.error(`[Processor] 完成标记失败 (但向量已存储):`, completeError);
      // 不抛出异常,因为向量已成功存储
    }

    logger.info(`✅ 完成 (${processingTime}ms):`, job.entity_type, job.entity_id.slice(0, 8));

    return {
      success: true,
      jobId: job.job_id,
      entityType: job.entity_type,
      entityId: job.entity_id,
      processingTime,
    };
  } catch (error: any) {
    const processingTime = Date.now() - startTime;
    const errorMessage = error.message || String(error);

    logger.error(`❌ 失败 (${processingTime}ms):`, {
      type: job.entity_type,
      id: job.entity_id.slice(0, 8),
      error: errorMessage,
    });

    // 标记任务失败 (自动重试逻辑在数据库触发器中)
    try {
      await supabase.rpc('fail_embedding_job', {
        p_job_id: job.job_id,
        p_error_message: errorMessage.substring(0, 500), // 限制错误消息长度
        p_user_id: userId,
      });
    } catch (failError: any) {
      logger.error(`[Processor] 失败标记失败:`, failError.message);
    }

    return {
      success: false,
      jobId: job.job_id,
      entityType: job.entity_type,
      entityId: job.entity_id,
      processingTime,
      error: errorMessage,
    };
  }
}

/**
 * 批量处理向量生成任务
 *
 * @param supabase - Supabase 客户端 (Service Role)
 * @param userId - 用户ID
 * @param batchSize - 每批处理的任务数量 (默认10)
 * @param maxConcurrent - 最大并发数 (默认3)
 * @returns 批处理结果
 */
export async function processBatchEmbeddings(
  supabase: SupabaseClient,
  userId: string,
  batchSize: number = 10,
  maxConcurrent: number = 3
): Promise<BatchProcessResult> {
  const startTime = Date.now();

  logger.info(`[Batch Processor] 开始批量处理:`, {
    userId: userId.slice(0, 8),
    batchSize,
    maxConcurrent,
  });

  try {
    // 1. 获取待处理任务 (按优先级和创建时间排序)
    const { data: jobs, error } = await supabase
      .from('embedding_jobs')
      .select('id, entity_type, entity_id, content, priority')
      .eq('status', 'pending')
      .eq('created_by', userId)
      .order('priority', { ascending: true }) // 优先级低数字先处理
      .order('created_at', { ascending: true }) // 先创建的先处理
      .limit(batchSize);

    if (error) {
      throw new Error(`获取任务失败: ${error.message}`);
    }

    if (!jobs || jobs.length === 0) {
      logger.info(`[Batch Processor] 队列为空,无任务处理`);
      return {
        total: 0,
        success: 0,
        failed: 0,
        results: [],
        totalTime: Date.now() - startTime,
      };
    }

    logger.info(`[Batch Processor] 获取到 ${jobs.length} 个任务`);

    // 2. 转换为 EmbeddingJob 格式
    const embeddingJobs: EmbeddingJob[] = jobs.map((job) => ({
      job_id: job.id,
      entity_type: job.entity_type as EntityType,
      entity_id: job.entity_id,
      content: job.content,
      priority: job.priority,
    }));

    // 3. 分批并发处理 (每批 maxConcurrent 个)
    const results: ProcessResult[] = [];
    for (let i = 0; i < embeddingJobs.length; i += maxConcurrent) {
      const batch = embeddingJobs.slice(i, i + maxConcurrent);

      logger.info(
        `[Batch Processor] 处理批次 ${Math.floor(i / maxConcurrent) + 1}/${Math.ceil(embeddingJobs.length / maxConcurrent)} (${batch.length} 个任务)`,
      );

      const batchResults = await Promise.all(
        batch.map((job) => processEmbeddingJob(supabase, job, userId))
      );

      results.push(...batchResults);
    }

    // 4. 统计结果
    const successCount = results.filter((r) => r.success).length;
    const failedCount = results.filter((r) => !r.success).length;
    const totalTime = Date.now() - startTime;

    logger.info(`[Batch Processor] 批量处理完成:`, {
      total: results.length,
      success: successCount,
      failed: failedCount,
      totalTime: `${totalTime}ms`,
      avgTime: `${Math.round(totalTime / results.length)}ms/任务`,
    });

    return {
      total: results.length,
      success: successCount,
      failed: failedCount,
      results,
      totalTime,
    };
  } catch (error: any) {
    const totalTime = Date.now() - startTime;
    logger.error(`[Batch Processor] 批量处理失败:`, error.message);

    return {
      total: 0,
      success: 0,
      failed: 0,
      results: [],
      totalTime,
    };
  }
}

/**
 * 使用 RPC 函数获取下一个待处理任务 (推荐使用)
 *
 * 优势:
 * - 原子操作,避免并发冲突 (FOR UPDATE SKIP LOCKED)
 * - 自动更新状态为 processing
 * - 按优先级和创建时间排序
 *
 * @param supabase - Supabase 客户端 (Service Role)
 * @param userId - 用户ID
 * @returns 任务数据或 null (队列为空)
 */
export async function getNextEmbeddingJob(
  supabase: SupabaseClient,
  userId: string
): Promise<EmbeddingJob | null> {
  try {
    const { data, error } = await supabase.rpc('get_next_embedding_job', {
      p_user_id: userId,
    });

    if (error) {
      throw new Error(`获取任务失败: ${error.message}`);
    }

    if (!data || data.length === 0) {
      return null;
    }

    // RPC 返回数组,取第一个
    const job = Array.isArray(data) ? data[0] : data;

    return {
      job_id: job.job_id,
      entity_type: job.entity_type as EntityType,
      entity_id: job.entity_id,
      content: job.content,
      priority: job.priority,
    };
  } catch (error: any) {
    logger.error(`[Processor] 获取任务失败:`, error.message);
    return null;
  }
}

/**
 * 处理单个用户的所有待处理任务
 *
 * @param supabase - Supabase 客户端 (Service Role)
 * @param userId - 用户ID
 * @param maxJobs - 最大处理任务数 (默认100)
 * @returns 处理结果
 */
export async function processAllPendingJobs(
  supabase: SupabaseClient,
  userId: string,
  maxJobs: number = 100
): Promise<BatchProcessResult> {
  const startTime = Date.now();
  const results: ProcessResult[] = [];

  logger.info(`[All Jobs Processor] 开始处理用户所有待处理任务:`, {
    userId: userId.slice(0, 8),
    maxJobs,
  });

  let processedCount = 0;

  while (processedCount < maxJobs) {
    // 1. 获取下一个任务 (使用 RPC,自动加锁)
    const job = await getNextEmbeddingJob(supabase, userId);

    if (!job) {
      logger.info(`[All Jobs Processor] 队列为空,已处理 ${processedCount} 个任务`);
      break;
    }

    // 2. 处理任务
    const result = await processEmbeddingJob(supabase, job, userId);
    results.push(result);
    processedCount++;

    // 3. 短暂延迟,避免 API 速率限制
    if (processedCount < maxJobs) {
      await sleep(200); // 200ms 延迟
    }
  }

  const successCount = results.filter((r) => r.success).length;
  const failedCount = results.filter((r) => !r.success).length;
  const totalTime = Date.now() - startTime;

  logger.info(`[All Jobs Processor] 所有任务处理完成:`, {
    total: results.length,
    success: successCount,
    failed: failedCount,
    totalTime: `${totalTime}ms`,
  });

  return {
    total: results.length,
    success: successCount,
    failed: failedCount,
    results,
    totalTime,
  };
}

// ============================================================================
// 辅助函数
// ============================================================================

/**
 * 根据实体类型获取数据库表名
 */
function getTableName(entityType: EntityType): string {
  const tableMap: Record<EntityType, string> = {
    notebook: 'notebooks',
    project: 'projects',
    task: 'tasks',
  };

  return tableMap[entityType];
}

/**
 * Sleep 函数
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
