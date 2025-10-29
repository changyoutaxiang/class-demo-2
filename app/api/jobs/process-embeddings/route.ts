import { logger } from '@/lib/utils/logger';
/**
 * 向量队列处理器 API Route
 *
 * 端点: POST /api/jobs/process-embeddings
 *
 * 功能:
 * 1. 获取当前用户的待处理任务
 * 2. 批量处理向量生成
 * 3. 返回处理结果统计
 *
 * 使用场景:
 * - 手动触发: 用户在设置页面点击"立即生成向量"按钮
 * - 定时任务: Cron job 定期调用 (每5分钟)
 * - 批量回填: 历史数据向量化
 *
 * 安全性:
 * - 需要用户认证 (Session Token)
 * - 使用 Service Role Key 访问数据库
 * - 只处理当前用户的任务
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';
import {
  processBatchEmbeddings,
  processAllPendingJobs,
} from '@/lib/services/embedding-processor';

/**
 * POST /api/jobs/process-embeddings
 *
 * Query参数:
 * - mode: 'batch' (批量处理,默认) | 'all' (处理所有待处理任务)
 * - batchSize: 批量大小 (默认10)
 * - maxConcurrent: 最大并发数 (默认3)
 * - maxJobs: 最大处理任务数 (mode=all时有效,默认100)
 */
export async function POST(req: NextRequest) {
  try {
    // 1. 验证用户身份 (使用服务端客户端获取 session)
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: '未授权访问,请先登录' }, { status: 401 });
    }

    logger.info(`[Process API] 收到处理请求:`, {
      userId: user.id.slice(0, 8),
      email: user.email,
    });

    // 2. 创建 Service Role 客户端 (用于绕过 RLS)
    const serviceSupabase = createServiceClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // 3. 解析查询参数
    const { searchParams } = new URL(req.url);
    const mode = (searchParams.get('mode') as 'batch' | 'all') || 'batch';
    const batchSize = parseInt(searchParams.get('batchSize') || '10', 10);
    const maxConcurrent = parseInt(searchParams.get('maxConcurrent') || '3', 10);
    const maxJobs = parseInt(searchParams.get('maxJobs') || '100', 10);

    logger.info(`[Process API] 处理模式: ${mode}`, {
      batchSize,
      maxConcurrent,
      maxJobs,
    });

    // 4. 执行处理
    let result;

    if (mode === 'all') {
      // 处理所有待处理任务 (适用于批量回填)
      result = await processAllPendingJobs(serviceSupabase, user.id, maxJobs);
    } else {
      // 批量处理 (默认模式)
      result = await processBatchEmbeddings(serviceSupabase, user.id, batchSize, maxConcurrent);
    }

    // 5. 返回结果
    return NextResponse.json({
      success: true,
      data: {
        mode,
        total: result.total,
        success: result.success,
        failed: result.failed,
        totalTime: result.totalTime,
        avgTime: result.total > 0 ? Math.round(result.totalTime / result.total) : 0,
      },
      message:
        result.total === 0
          ? '队列为空,无待处理任务'
          : `成功处理 ${result.success}/${result.total} 个任务`,
    });
  } catch (error: any) {
    logger.error('[Process API] 处理失败:', error);

    return NextResponse.json(
      {
        success: false,
        error: error.message || '向量生成失败',
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/jobs/process-embeddings
 *
 * 查询当前用户的队列状态
 */
export async function GET(req: NextRequest) {
  try {
    // 1. 验证用户身份
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: '未授权访问,请先登录' }, { status: 401 });
    }

    // 2. 创建 Service Role 客户端
    const serviceSupabase = createServiceClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // 3. 查询队列统计
    const { data: stats, error: statsError } = await serviceSupabase
      .from('embedding_jobs')
      .select('status, priority, entity_type')
      .eq('created_by', user.id);

    if (statsError) {
      throw new Error(`查询队列失败: ${statsError.message}`);
    }

    // 4. 统计分析
    const pending = stats?.filter((job) => job.status === 'pending').length || 0;
    const processing = stats?.filter((job) => job.status === 'processing').length || 0;
    const completed = stats?.filter((job) => job.status === 'completed').length || 0;
    const failed = stats?.filter((job) => job.status === 'failed').length || 0;

    const byEntityType = {
      notebook: stats?.filter((job) => job.entity_type === 'notebook').length || 0,
      project: stats?.filter((job) => job.entity_type === 'project').length || 0,
      task: stats?.filter((job) => job.entity_type === 'task').length || 0,
    };

    const byPriority = {
      high: stats?.filter((job) => job.priority === 1 || job.priority === 2).length || 0,
      medium: stats?.filter((job) => job.priority === 3).length || 0,
      low: stats?.filter((job) => job.priority === 4 || job.priority === 5).length || 0,
    };

    return NextResponse.json({
      success: true,
      data: {
        total: stats?.length || 0,
        byStatus: {
          pending,
          processing,
          completed,
          failed,
        },
        byEntityType,
        byPriority,
      },
    });
  } catch (error: any) {
    logger.error('[Process API] 查询队列失败:', error);

    return NextResponse.json(
      {
        success: false,
        error: error.message || '查询队列失败',
      },
      { status: 500 }
    );
  }
}
