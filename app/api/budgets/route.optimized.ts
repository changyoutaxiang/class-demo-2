import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import globalCache, { MemoryCache } from '@/lib/cache/memory-cache';

// =====================================================
// 缓存配置
// =====================================================
const cache = new MemoryCache(
  5 * 60 * 1000, // ttl: 5分钟
  100,           // maxSize: 100条
  60000          // cleanupInterval: 1分钟
);

// =====================================================
// 工具函数
// =====================================================

/**
 * 生成预算缓存键
 */
function getBudgetsCacheKey(userId: string, projectId?: string): string {
  return projectId && projectId !== 'all'
    ? `budgets:user:${userId}:project:${projectId}`
    : `budgets:user:${userId}:all`;
}

/**
 * 清除预算相关缓存
 */
function invalidateBudgetsCaches(userId: string, projectId?: string): void {
  // 清除特定项目的缓存
  if (projectId) {
    cache.delete(getBudgetsCacheKey(userId, projectId));
  }
  // 清除全部预算缓存
  cache.delete(getBudgetsCacheKey(userId));
}

/**
 * 生成预算编号
 */
function generateBudgetId(existingBudgets: Array<{ budget_id?: string | null }>): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const yearMonth = `${year}${month}`;

  // 从现有编号中提取最大序号
  const seqNumbers = existingBudgets
    .map(b => {
      const match = b.budget_id?.match(/BUD-\d{6}-(\d{3})/);
      return match ? parseInt(match[1]) : 0;
    })
    .filter(seq => seq > 0);

  const nextSeq = seqNumbers.length > 0 ? Math.max(...seqNumbers) + 1 : 1;
  return `BUD-${yearMonth}-${String(nextSeq).padStart(3, '0')}`;
}

// =====================================================
// GET - 获取预算列表（带缓存）
// =====================================================
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();

    // 1. 验证用户
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: '未授权' }, { status: 401 });
    }

    // 2. 解析参数
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('project_id');

    // 3. 检查缓存
    const cacheKey = getBudgetsCacheKey(user.id, projectId || undefined);
    const cached = cache.get(cacheKey);
    if (cached) {
      return NextResponse.json(cached, {
        headers: {
          'X-Cache': 'HIT',
          'X-Cache-Key': cacheKey
        }
      });
    }

    // 4. 构建查询
    let query = supabase
      .from('project_budgets')
      .select('*')
      .eq('created_by', user.id)
      .order('created_at', { ascending: false });

    if (projectId && projectId !== 'all') {
      query = query.eq('project_id', projectId);
    }

    // 5. 执行查询
    const { data, error } = await query;

    if (error) {
      console.error('[Budgets API] 获取预算列表失败:', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    // 6. 缓存结果
    const result = data || [];
    cache.set(cacheKey, result);

    return NextResponse.json(result, {
      headers: {
        'X-Cache': 'MISS',
        'X-Cache-Key': cacheKey
      }
    });
  } catch (error) {
    console.error('[Budgets API] 获取预算列表错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// =====================================================
// POST - 创建新预算（优化版本）
// =====================================================
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    // 1. 验证用户
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: '未授权' }, { status: 401 });
    }

    // 2. 解析请求体
    const body = await request.json();

    // 3. 获取当月已有的预算数量（优化：只查询必要字段）
    const now = new Date();
    const yearMonth = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;

    const { data: existingBudgets } = await supabase
      .from('project_budgets')
      .select('budget_id')
      .eq('created_by', user.id)
      .like('budget_id', `BUD-${yearMonth}-%`)
      .order('created_at', { ascending: false });

    // 4. 生成预算编号
    const budgetId = generateBudgetId(existingBudgets || []);

    // 5. 处理预算名称（批量查询避免多次请求）
    let budgetName = body.budget_name;
    if (!budgetName && body.project_id) {
      const { data: project } = await supabase
        .from('projects')
        .select('name')
        .eq('id', body.project_id)
        .eq('created_by', user.id)
        .single();

      if (project) {
        budgetName = project.name;
      }
    }

    // 6. 创建预算
    const { data, error } = await supabase
      .from('project_budgets')
      .insert([{
        ...body,
        budget_id: budgetId,
        budget_name: budgetName || body.budget_name || '未命名预算',
        status: body.status || 'draft',
        created_by: user.id
      }])
      .select()
      .single();

    if (error) {
      console.error('[Budgets API] 创建预算失败:', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    // 7. 清除缓存
    invalidateBudgetsCaches(user.id, body.project_id);

    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    console.error('[Budgets API] 创建预算错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// =====================================================
// PUT - 更新预算（优化版本）
// =====================================================
export async function PUT(request: NextRequest) {
  try {
    const supabase = await createClient();

    // 1. 验证用户
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: '未授权' }, { status: 401 });
    }

    // 2. 解析参数
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: '缺少预算ID' }, { status: 400 });
    }

    const body = await request.json();

    // 3. 检查预算是否存在并验证权限
    const { data: existingBudget } = await supabase
      .from('project_budgets')
      .select('budget_id, project_id, created_by')
      .eq('id', id)
      .single();

    if (!existingBudget) {
      return NextResponse.json({ error: '预算不存在' }, { status: 404 });
    }

    if (existingBudget.created_by !== user.id) {
      return NextResponse.json({ error: '无权限' }, { status: 403 });
    }

    // 4. 准备更新数据
    const updateData = { ...body };

    // 5. 生成预算编号（如果缺失）
    if (!existingBudget.budget_id) {
      const now = new Date();
      const yearMonth = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;

      const { data: monthBudgets } = await supabase
        .from('project_budgets')
        .select('budget_id')
        .eq('created_by', user.id)
        .like('budget_id', `BUD-${yearMonth}-%`)
        .order('created_at', { ascending: false });

      updateData.budget_id = generateBudgetId(monthBudgets || []);
    }

    // 6. 更新预算
    const { data, error } = await supabase
      .from('project_budgets')
      .update(updateData)
      .eq('id', id)
      .eq('created_by', user.id)
      .select()
      .single();

    if (error) {
      console.error('[Budgets API] 更新预算失败:', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    // 7. 清除缓存
    invalidateBudgetsCaches(user.id, existingBudget.project_id);

    return NextResponse.json(data);
  } catch (error) {
    console.error('[Budgets API] 更新预算错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// =====================================================
// DELETE - 删除预算（优化版本）
// =====================================================
export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient();

    // 1. 验证用户
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: '未授权' }, { status: 401 });
    }

    // 2. 解析参数
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: '缺少预算ID' }, { status: 400 });
    }

    // 3. 先查询预算（用于清除缓存和权限验证）
    const { data: existingBudget } = await supabase
      .from('project_budgets')
      .select('project_id, created_by')
      .eq('id', id)
      .single();

    if (!existingBudget) {
      return NextResponse.json({ error: '预算不存在' }, { status: 404 });
    }

    if (existingBudget.created_by !== user.id) {
      return NextResponse.json({ error: '无权限' }, { status: 403 });
    }

    // 4. 删除预算
    const { error } = await supabase
      .from('project_budgets')
      .delete()
      .eq('id', id)
      .eq('created_by', user.id);

    if (error) {
      console.error('[Budgets API] 删除预算失败:', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    // 5. 清除缓存
    invalidateBudgetsCaches(user.id, existingBudget.project_id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[Budgets API] 删除预算错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}
