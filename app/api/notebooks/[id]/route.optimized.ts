import { logger } from '@/lib/utils/logger';
/**
 * Day 12: Notebooks Detail API 优化版本
 * 基于 Day 11 Projects API 优化模式
 *
 * 优化内容:
 * 1. 添加请求级缓存
 * 2. 改进错误处理和日志
 * 3. 优化数据库查询
 * 4. 增强类型安全
 * 5. 添加性能监控
 */

import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { UpdateNotebookInput } from '@/types/notebook';

// =====================================================
// 请求级缓存
// =====================================================
const NOTEBOOK_CACHE = new Map<string, { data: any; timestamp: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5分钟缓存

/**
 * 生成缓存键
 */
function getCacheKey(notebookId: string, userId: string): string {
  return `notebook:${notebookId}:${userId}`;
}

/**
 * 清理过期缓存
 */
function cleanupExpiredCache() {
  const now = Date.now();
  for (const [key, value] of NOTEBOOK_CACHE.entries()) {
    if (now - value.timestamp > CACHE_TTL) {
      NOTEBOOK_CACHE.delete(key);
    }
  }
}

/**
 * 获取缓存数据
 */
function getCache(key: string) {
  const cached = NOTEBOOK_CACHE.get(key);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data;
  }
  return null;
}

/**
 * 设置缓存数据
 */
function setCache(key: string, data: any) {
  cleanupExpiredCache();
  NOTEBOOK_CACHE.set(key, { data, timestamp: Date.now() });
}

/**
 * 清除笔记本缓存
 */
function invalidateNotebookCache(notebookId: string) {
  for (const key of NOTEBOOK_CACHE.keys()) {
    if (key.startsWith(`notebook:${notebookId}:`)) {
      NOTEBOOK_CACHE.delete(key);
    }
  }
}

// =====================================================
// GET /api/notebooks/[id] - 获取单个记事本（优化版）
// =====================================================
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const startTime = performance.now();

  try {
    const { id } = await params;

    // 1. 验证 ID 有效性
    if (!id || id === 'undefined' || id === 'null') {
      return NextResponse.json(
        { error: 'Invalid notebook ID' },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // 2. 获取并验证用户身份
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: '未授权' },
        { status: 401 }
      );
    }

    // 3. 检查缓存
    const cacheKey = getCacheKey(id, user.id);
    const cachedData = getCache(cacheKey);
    if (cachedData) {
      logger.info(`✅ Cache hit for notebook ${id} (${performance.now() - startTime}ms)`);
      return NextResponse.json(cachedData);
    }

    // 4. 查询笔记本数据（不使用 JOIN，改用批量查询）
    const { data: notebook, error } = await supabase
      .from('notebooks')
      .select('*')
      .eq('id', id)
      .eq('created_by', user.id) // 确保用户只能访问自己的笔记本
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json(
          { error: 'Notebook not found' },
          { status: 404 }
        );
      }
      logger.error('❌ Error fetching notebook:', {
        notebook_id: id,
        user_id: user.id,
        error: getErrorMessage(error),
        code: (error as any).code,
      });
      return NextResponse.json(
        { error: getErrorMessage(error) },
        { status: 500 }
      );
    }

    // 5. 批量获取关联数据
    const enrichedNotebook = { ...notebook };

    if (notebook.project_id) {
      const { data: project } = await supabase
        .from('projects')
        .select('id, name')
        .eq('id', notebook.project_id)
        .single();
      enrichedNotebook.project = project;
    }

    if (notebook.task_id) {
      const { data: task } = await supabase
        .from('tasks')
        .select('id, name, project_id')
        .eq('id', notebook.task_id)
        .single();
      enrichedNotebook.task = task;
    }

    // 6. 缓存结果
    setCache(cacheKey, enrichedNotebook);

    const endTime = performance.now();
    logger.info(`✅ Fetched notebook ${id} (user: ${user.id}, ${endTime - startTime}ms)`);

    return NextResponse.json(enrichedNotebook);
  } catch (error) {
    logger.error('❌ Unexpected error in GET /api/notebooks/[id]:', {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// =====================================================
// PUT /api/notebooks/[id] - 更新记事本（优化版）
// =====================================================
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const startTime = performance.now();

  try {
    const { id } = await params;

    // 1. 验证 ID 有效性
    if (!id || id === 'undefined' || id === 'null') {
      return NextResponse.json(
        { error: 'Invalid notebook ID' },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // 2. 获取并验证用户身份
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: '未授权' },
        { status: 401 }
      );
    }

    // 3. 解析请求体
    const body: UpdateNotebookInput = await request.json();

    // 4. 更新记事本（RLS 会自动验证权限）
    const { data, error } = await supabase
      .from('notebooks')
      .update({
        ...body,
        updated_at: new Date().toISOString(), // 显式更新时间戳
      })
      .eq('id', id)
      .eq('created_by', user.id) // 确保用户只能更新自己的笔记本
      .select()
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json(
          { error: 'Notebook not found' },
          { status: 404 }
        );
      }
      logger.error('❌ Error updating notebook:', {
        notebook_id: id,
        user_id: user.id,
        error: getErrorMessage(error),
        code: (error as any).code,
      });
      return NextResponse.json(
        { error: getErrorMessage(error) },
        { status: 500 }
      );
    }

    // 5. 清除缓存
    invalidateNotebookCache(id);

    const endTime = performance.now();
    logger.info(`✅ Updated notebook ${id} (user: ${user.id}, ${endTime - startTime}ms)`);

    return NextResponse.json(data);
  } catch (error) {
    logger.error('❌ Unexpected error in PUT /api/notebooks/[id]:', {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// =====================================================
// DELETE /api/notebooks/[id] - 删除记事本（优化版）
// =====================================================
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const startTime = performance.now();

  try {
    const { id } = await params;

    // 1. 验证 ID 有效性
    if (!id || id === 'undefined' || id === 'null') {
      return NextResponse.json(
        { error: 'Invalid notebook ID' },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // 2. 获取并验证用户身份
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: '未授权' },
        { status: 401 }
      );
    }

    // 3. 删除记事本（RLS 会自动验证权限）
    const { error } = await supabase
      .from('notebooks')
      .delete()
      .eq('id', id)
      .eq('created_by', user.id); // 确保用户只能删除自己的笔记本

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json(
          { error: 'Notebook not found' },
          { status: 404 }
        );
      }
      logger.error('❌ Error deleting notebook:', {
        notebook_id: id,
        user_id: user.id,
        error: getErrorMessage(error),
        code: (error as any).code,
      });
      return NextResponse.json(
        { error: getErrorMessage(error) },
        { status: 500 }
      );
    }

    // 4. 清除缓存
    invalidateNotebookCache(id);

    const endTime = performance.now();
    logger.info(`✅ Deleted notebook ${id} (user: ${user.id}, ${endTime - startTime}ms)`);

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    logger.error('❌ Unexpected error in DELETE /api/notebooks/[id]:', {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
