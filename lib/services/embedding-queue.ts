import { logger } from '@/lib/utils/logger';
/**
 * 向量生成任务队列服务
 *
 * 功能:
 * - 插入向量生成任务到队列
 * - 构建实体内容用于生成向量
 * - 支持幂等性 (通过内容哈希)
 * - 支持优先级配置
 *
 * 使用场景:
 * - Notebooks CRUD API
 * - Projects CRUD API
 * - Tasks CRUD API
 */

import { createClient } from '@/lib/supabase/server';
import crypto from 'crypto';

// ==================== 类型定义 ====================

export type EntityType = 'notebook' | 'project' | 'task';

export interface EmbeddingJobOptions {
  /** 实体类型 */
  entityType: EntityType;
  /** 实体ID */
  entityId: string;
  /** 用于生成向量的文本内容 */
  content: string;
  /** 优先级 (1最高, 5最低) */
  priority?: 1 | 2 | 3 | 4 | 5;
  /** 用户ID */
  userId: string;
}

export interface EmbeddingJobResult {
  /** 是否成功 */
  success: boolean;
  /** 任务ID (如果成功) */
  jobId?: string;
  /** 是否跳过 (已存在相同任务) */
  skipped?: boolean;
  /** 错误信息 (如果失败) */
  error?: string;
}

// ==================== 核心函数 ====================

/**
 * 插入向量生成任务到队列
 *
 * 特点:
 * - 自动计算内容哈希 (SHA-256), 避免重复生成
 * - 支持优先级配置 (1最高, 5最低)
 * - 幂等性: 相同实体 + 相同内容哈希 → 跳过插入
 * - 异步非阻塞: 不影响主业务流程
 *
 * @param options 任务配置选项
 * @returns 任务插入结果
 *
 * @example
 * ```typescript
 * await insertEmbeddingJob({
 *   entityType: 'notebook',
 *   entityId: notebook.id,
 *   content: buildEntityContent('notebook', notebook),
 *   priority: 2,  // 高优先级
 *   userId: user.id
 * });
 * ```
 */
export async function insertEmbeddingJob(
  options: EmbeddingJobOptions
): Promise<EmbeddingJobResult> {
  const { entityType, entityId, content, priority = 3, userId } = options;

  try {
    // 1. 验证内容长度
    if (!content || content.trim().length < 10) {
      logger.warn('[EmbeddingQueue] 内容过短,跳过向量生成:', {
        entityType,
        entityId,
        contentLength: content?.length || 0,
      });
      return { success: false, error: '内容过短 (最少10个字符)' };
    }

    // 2. 计算内容哈希 (用于幂等性)
    const contentHash = crypto
      .createHash('sha256')
      .update(content.trim())
      .digest('hex');

    // 3. 检查是否已存在相同任务
    const supabase = await createClient();
    const { data: existing, error: checkError } = await supabase
      .from('embedding_jobs')
      .select('id, status')
      .eq('entity_type', entityType)
      .eq('entity_id', entityId)
      .eq('content_hash', contentHash)
      .maybeSingle();

    if (checkError) {
      logger.error('[EmbeddingQueue] 检查任务失败:', checkError);
      return { success: false, error: checkError.message };
    }

    // 已存在且未失败 → 跳过
    if (existing && existing.status !== 'failed') {
      logger.info('[EmbeddingQueue] 任务已存在,跳过:', {
        entityType,
        entityId,
        status: existing.status,
        jobId: existing.id,
      });
      return { success: true, skipped: true, jobId: existing.id };
    }

    // 4. 插入新任务
    const { data: job, error: insertError } = await supabase
      .from('embedding_jobs')
      .insert({
        entity_type: entityType,
        entity_id: entityId,
        content,
        content_hash: contentHash,
        priority,
        created_by: userId,
      })
      .select('id')
      .single();

    if (insertError) {
      logger.error('[EmbeddingQueue] 插入任务失败:', insertError);
      return { success: false, error: insertError.message };
    }

    logger.info('[EmbeddingQueue] 任务已入队:', {
      entityType,
      entityId,
      jobId: job.id,
      priority,
      contentLength: content.length,
    });

    return { success: true, jobId: job.id };
  } catch (error: any) {
    logger.error('[EmbeddingQueue] 意外错误:', error);
    return { success: false, error: error.message };
  }
}

// ==================== 内容构建函数 ====================

/**
 * 构建实体内容 (用于生成向量)
 *
 * 根据不同的实体类型,提取关键字段并组合成文本
 *
 * @param entityType 实体类型
 * @param entity 实体对象
 * @returns 用于生成向量的文本内容
 *
 * @example
 * ```typescript
 * // Notebook
 * buildEntityContent('notebook', notebook)
 * // → "标题: 我的笔记\n内容: 笔记正文...\n标签: tech, ai"
 *
 * // Project
 * buildEntityContent('project', project)
 * // → "项目: 网站重构\n描述: 使用Next.js重构...\n目标: 提升性能50%"
 *
 * // Task
 * buildEntityContent('task', task)
 * // → "任务: 实现登录功能\n描述: 支持邮箱和手机号登录"
 * ```
 */
export function buildEntityContent(entityType: EntityType, entity: any): string {
  switch (entityType) {
    case 'notebook':
      return buildNotebookContent(entity);

    case 'project':
      return buildProjectContent(entity);

    case 'task':
      return buildTaskContent(entity);

    default:
      throw new Error(`未知实体类型: ${entityType}`);
  }
}

/**
 * 构建 Notebook 内容
 */
function buildNotebookContent(notebook: any): string {
  const parts: string[] = [];

  // 标题 (必需)
  if (notebook.title) {
    parts.push(`标题: ${notebook.title}`);
  }

  // 内容 (主要文本)
  if (notebook.content) {
    parts.push(`内容: ${notebook.content}`);
  }

  // 标签
  if (notebook.tags && notebook.tags.length > 0) {
    parts.push(`标签: ${notebook.tags.join(', ')}`);
  }

  // 文档类型
  if (notebook.document_type) {
    parts.push(`文档类型: ${notebook.document_type}`);
  }

  return parts.join('\n');
}

/**
 * 构建 Project 内容
 */
function buildProjectContent(project: any): string {
  const parts: string[] = [];

  // 项目名称 (必需)
  if (project.title) {
    parts.push(`项目: ${project.title}`);
  }

  // 描述
  if (project.description) {
    parts.push(`描述: ${project.description}`);
  }

  // 目标
  if (project.goals) {
    parts.push(`目标: ${project.goals}`);
  }

  // OKR 目标
  if (project.okr_objective) {
    parts.push(`OKR目标: ${project.okr_objective}`);
  }

  // 关键结果
  if (project.okr_key_results && project.okr_key_results.length > 0) {
    parts.push(`关键结果: ${project.okr_key_results.join('; ')}`);
  }

  // 状态和优先级
  if (project.status) {
    parts.push(`状态: ${project.status}`);
  }
  if (project.priority) {
    parts.push(`优先级: ${project.priority}`);
  }

  return parts.join('\n');
}

/**
 * 构建 Task 内容
 */
function buildTaskContent(task: any): string {
  const parts: string[] = [];

  // 任务标题 (必需)
  if (task.title) {
    parts.push(`任务: ${task.title}`);
  }

  // 描述
  if (task.description) {
    parts.push(`描述: ${task.description}`);
  }

  // 状态和优先级
  if (task.status) {
    parts.push(`状态: ${task.status}`);
  }
  if (task.priority) {
    parts.push(`优先级: ${task.priority}`);
  }

  return parts.join('\n');
}

// ==================== 优先级映射 ====================

/**
 * 根据操作类型获取优先级
 *
 * @param operation 操作类型 ('create' | 'update')
 * @returns 优先级 (1-5)
 */
export function getPriorityByOperation(
  operation: 'create' | 'update'
): 1 | 2 | 3 | 4 | 5 {
  switch (operation) {
    case 'create':
      return 2; // 高优先级 (新创建的实体)
    case 'update':
      return 3; // 普通优先级 (更新的实体)
    default:
      return 3;
  }
}
