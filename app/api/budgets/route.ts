import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { z } from 'zod';
import globalCache from '@/lib/cache/memory-cache';
import { CacheKeys } from '@/lib/cache/memory-cache';
import { performanceMonitor } from '@/lib/monitoring/performance-monitor';

// =====================================================
// 类型定义 (基于实际表结构)
// =====================================================
// project_budgets 表字段:
// - id: UUID (主键)
// - project_id: UUID (外键, 一对一关系)
// - total_budget: DECIMAL(15,2) (总预算)
// - actual_cost: DECIMAL(15,2) (实际成本)
// - currency: VARCHAR(10) (货币类型, 默认 'CNY')
// - created_at: TIMESTAMP
// - updated_at: TIMESTAMP
// =====================================================

// Zod 验证 schema
const BudgetCreateSchema = z.object({
  project_id: z.string().refine((val) => {
    // UUID v4 正则验证
    return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(val);
  }, { message: '项目ID必须是有效的UUID' }),
  total_budget: z.number().min(0, '总预算不能为负数').optional().default(0),
  actual_cost: z.number().min(0, '实际成本不能为负数').optional().default(0),
  currency: z.string().max(10).optional().default('CNY'),
});

const BudgetUpdateSchema = z.object({
  total_budget: z.number().min(0, '总预算不能为负数').optional(),
  actual_cost: z.number().min(0, '实际成本不能为负数').optional(),
  currency: z.string().max(10).optional(),
});

// =====================================================
// GET - 获取预算列表或单个预算
// =====================================================
// 查询参数:
// - project_id: 项目ID (可选)
// - id: 预算ID (可选, 用于获取单个预算)
// - sort_by: 排序字段 (total_budget|actual_cost|created_at|updated_at)
// - order: 排序方向 (asc|desc)
// - over_budget: 是否只显示超支预算 (true|false)
// =====================================================
export async function GET(request: NextRequest) {
  const startTime = performance.now();

  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);

    // 获取当前用户
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: '未授权' }, { status: 401 });
    }

    const projectId = searchParams.get('project_id');
    const budgetId = searchParams.get('id');
    const sortBy = searchParams.get('sort_by') || 'updated_at';
    const order = searchParams.get('order') || 'desc';
    const overBudget = searchParams.get('over_budget') === 'true';

    // 检查缓存
    const cacheKey = CacheKeys.budgets.list(projectId || 'all');
    const cached = globalCache.get(cacheKey);
    if (cached) {
      const duration = performance.now() - startTime;
      performanceMonitor.recordRequest({
        timestamp: Date.now(),
        method: 'GET',
        endpoint: '/api/budgets',
        duration,
        statusCode: 200,
        userId: user.id,
        cacheHit: true,
      });

      return NextResponse.json(cached, {
        headers: { 'X-Cache': 'HIT' }
      });
    }

    // 单个预算查询
    if (budgetId) {
      const { data, error } = await supabase
        .from('project_budgets')
        .select('*, projects(id, name, status)')
        .eq('id', budgetId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          return NextResponse.json({ error: '预算不存在' }, { status: 404 });
        }
        console.error('获取预算失败:', error);
        return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
      }

      // 返回enriched数据
      const enrichedData = {
        ...data,
        remaining_budget: data.total_budget - data.actual_cost,
        usage_rate: data.total_budget > 0
          ? ((data.actual_cost / data.total_budget) * 100).toFixed(2)
          : '0.00',
        is_over_budget: data.actual_cost > data.total_budget,
      };

      // 缓存单个预算
      globalCache.set(cacheKey, enrichedData, 5 * 60 * 1000);

      // 记录性能
      const duration = performance.now() - startTime;
      performanceMonitor.recordRequest({
        timestamp: Date.now(),
        method: 'GET',
        endpoint: '/api/budgets',
        duration,
        statusCode: 200,
        userId: user.id,
        cacheHit: false,
      });

      return NextResponse.json(enrichedData, {
        headers: { 'X-Cache': 'MISS' }
      });
    }

    // 列表查询
    let query = supabase
      .from('project_budgets')
      .select('*, projects(id, name, status)'); // 关联项目信息

    // 过滤：特定项目
    if (projectId && projectId !== 'all') {
      query = query.eq('project_id', projectId);
    }

    // 过滤：超支预算
    if (overBudget) {
      // 使用原始 SQL 条件
      query = query.filter('actual_cost', 'gt', 'total_budget');
    }

    // 排序
    const ascending = order === 'asc';
    const validSortFields = ['total_budget', 'actual_cost', 'created_at', 'updated_at'];
    const sortField = validSortFields.includes(sortBy) ? sortBy : 'updated_at';

    query = query.order(sortField, { ascending, nullsFirst: false });

    const { data, error } = await query;

    if (error) {
      console.error('获取预算列表失败:', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    // 计算派生字段
    const enrichedData = (data || []).map(budget => ({
      ...budget,
      remaining_budget: budget.total_budget - budget.actual_cost,
      usage_rate: budget.total_budget > 0
        ? ((budget.actual_cost / budget.total_budget) * 100).toFixed(2)
        : '0.00',
      is_over_budget: budget.actual_cost > budget.total_budget,
    }));

    // 缓存列表结果
    globalCache.set(cacheKey, enrichedData, 5 * 60 * 1000);

    // 记录性能
    const duration = performance.now() - startTime;
    performanceMonitor.recordRequest({
      timestamp: Date.now(),
      method: 'GET',
      endpoint: '/api/budgets',
      duration,
      statusCode: 200,
      userId: user.id,
      cacheHit: false,
    });

    return NextResponse.json(enrichedData, {
      headers: { 'X-Cache': 'MISS' }
    });
  } catch (error) {
    console.error('获取预算列表错误:', error);
    const duration = performance.now() - startTime;
    performanceMonitor.recordRequest({
      timestamp: Date.now(),
      method: 'GET',
      endpoint: '/api/budgets',
      duration,
      statusCode: 500,
      cacheHit: false,
      error: String(error),
    });
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// =====================================================
// POST - 创建新预算
// =====================================================
// 请求体:
// {
//   project_id: string (必需),
//   total_budget: number (可选, 默认 0),
//   actual_cost: number (可选, 默认 0),
//   currency: string (可选, 默认 'CNY')
// }
// =====================================================
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const body = await request.json();

    // 验证输入
    const validationResult = BudgetCreateSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { error: '输入验证失败', details: validationResult.error.issues },
        { status: 400 }
      );
    }

    const validatedData = validationResult.data;

    // 检查项目是否存在
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('id')
      .eq('id', validatedData.project_id)
      .single();

    if (projectError || !project) {
      return NextResponse.json({ error: '项目不存在' }, { status: 404 });
    }

    // 检查是否已存在预算（一对一关系）
    const { data: existingBudget } = await supabase
      .from('project_budgets')
      .select('id')
      .eq('project_id', validatedData.project_id)
      .maybeSingle();

    if (existingBudget) {
      return NextResponse.json(
        { error: '该项目已存在预算记录，请使用更新接口' },
        { status: 409 }
      );
    }

    // 创建预算
    const { data, error } = await supabase
      .from('project_budgets')
      .insert([validatedData])
      .select('*, projects(id, name, status)')
      .single();

    if (error) {
      console.error('创建预算失败:', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    // 返回enriched数据
    const enrichedData = {
      ...data,
      remaining_budget: data.total_budget - data.actual_cost,
      usage_rate: data.total_budget > 0
        ? ((data.actual_cost / data.total_budget) * 100).toFixed(2)
        : '0.00',
      is_over_budget: data.actual_cost > data.total_budget,
    };

    // 清除缓存
    globalCache.invalidateByPrefix('budgets');

    return NextResponse.json(enrichedData, { status: 201 });
  } catch (error) {
    console.error('创建预算错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// =====================================================
// PUT - 更新预算
// =====================================================
// 查询参数:
// - id: 预算ID (必需)
// 请求体:
// {
//   total_budget: number (可选),
//   actual_cost: number (可选),
//   currency: string (可选)
// }
// =====================================================
export async function PUT(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: '缺少预算ID' }, { status: 400 });
    }

    const body = await request.json();

    // 验证输入
    const validationResult = BudgetUpdateSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { error: '输入验证失败', details: validationResult.error.issues },
        { status: 400 }
      );
    }

    const validatedData = validationResult.data;

    // 检查预算是否存在
    const { data: existingBudget } = await supabase
      .from('project_budgets')
      .select('id')
      .eq('id', id)
      .maybeSingle();

    if (!existingBudget) {
      return NextResponse.json({ error: '预算不存在' }, { status: 404 });
    }

    // 更新预算 (updated_at 由触发器自动更新)
    const { data, error } = await supabase
      .from('project_budgets')
      .update(validatedData)
      .eq('id', id)
      .select('*, projects(id, name, status)')
      .single();

    if (error) {
      console.error('更新预算失败:', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    // 返回enriched数据
    const enrichedData = {
      ...data,
      remaining_budget: data.total_budget - data.actual_cost,
      usage_rate: data.total_budget > 0
        ? ((data.actual_cost / data.total_budget) * 100).toFixed(2)
        : '0.00',
      is_over_budget: data.actual_cost > data.total_budget,
    };

    // 清除缓存
    globalCache.invalidateByPrefix('budgets');

    return NextResponse.json(enrichedData);
  } catch (error) {
    console.error('更新预算错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// =====================================================
// PATCH - 增量更新实际成本
// =====================================================
// 查询参数:
// - id: 预算ID (必需)
// 请求体:
// {
//   amount: number (增加的金额, 可以为负数表示减少)
// }
// =====================================================
export async function PATCH(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: '缺少预算ID' }, { status: 400 });
    }

    const body = await request.json();
    const { amount } = body;

    if (typeof amount !== 'number') {
      return NextResponse.json({ error: '金额必须是数字' }, { status: 400 });
    }

    // 获取当前预算
    const { data: currentBudget, error: fetchError } = await supabase
      .from('project_budgets')
      .select('actual_cost')
      .eq('id', id)
      .single();

    if (fetchError) {
      return NextResponse.json({ error: '预算不存在' }, { status: 404 });
    }

    // 计算新的实际成本
    const newActualCost = Math.max(0, currentBudget.actual_cost + amount);

    // 更新
    const { data, error } = await supabase
      .from('project_budgets')
      .update({ actual_cost: newActualCost })
      .eq('id', id)
      .select('*, projects(id, name, status)')
      .single();

    if (error) {
      console.error('增量更新预算失败:', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    // 返回enriched数据
    const enrichedData = {
      ...data,
      remaining_budget: data.total_budget - data.actual_cost,
      usage_rate: data.total_budget > 0
        ? ((data.actual_cost / data.total_budget) * 100).toFixed(2)
        : '0.00',
      is_over_budget: data.actual_cost > data.total_budget,
    };

    // 清除缓存
    globalCache.invalidateByPrefix('budgets');

    return NextResponse.json(enrichedData);
  } catch (error) {
    console.error('增量更新预算错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// =====================================================
// DELETE - 删除预算
// =====================================================
// 查询参数:
// - id: 预算ID (必需)
// =====================================================
export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: '缺少预算ID' }, { status: 400 });
    }

    // 检查预算是否存在
    const { data: existingBudget } = await supabase
      .from('project_budgets')
      .select('id')
      .eq('id', id)
      .maybeSingle();

    if (!existingBudget) {
      return NextResponse.json({ error: '预算不存在' }, { status: 404 });
    }

    // 删除预算
    const { error } = await supabase
      .from('project_budgets')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('删除预算失败:', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    // 清除缓存
    globalCache.invalidateByPrefix('budgets');

    return NextResponse.json({ success: true, message: '预算已删除' });
  } catch (error) {
    console.error('删除预算错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}