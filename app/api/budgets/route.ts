import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { ProjectBudget } from '@/types/professional';

// GET - 获取预算列表
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('project_id');

    let query = supabase
      .from('project_budgets')
      .select('*')
      .order('created_at', { ascending: false });

    if (projectId && projectId !== 'all') {
      query = query.eq('project_id', projectId);
    }

    const { data, error } = await query;

    if (error) {
      console.error('获取预算列表失败:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data || []);
  } catch (error) {
    console.error('获取预算列表错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// POST - 创建新预算
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const body = await request.json();

    // 生成预算编号
    const { data: existingBudgets } = await supabase
      .from('project_budgets')
      .select('budget_id')
      .eq('project_id', body.project_id)
      .order('budget_id', { ascending: false })
      .limit(1);

    let nextBudgetNumber = 1;
    if (existingBudgets && existingBudgets.length > 0) {
      const lastBudgetId = existingBudgets[0].budget_id;
      const lastNumber = parseInt(lastBudgetId.replace('B', ''));
      nextBudgetNumber = lastNumber + 1;
    }

    const budgetId = `B${String(nextBudgetNumber).padStart(3, '0')}`;

    const { data, error } = await supabase
      .from('project_budgets')
      .insert([{
        ...body,
        budget_id: budgetId,
        status: body.status || 'draft'
      }])
      .select()
      .single();

    if (error) {
      console.error('创建预算失败:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    console.error('创建预算错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// PUT - 更新预算
export async function PUT(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: '缺少预算ID' }, { status: 400 });
    }

    const body = await request.json();
    const { data, error } = await supabase
      .from('project_budgets')
      .update(body)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('更新预算失败:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('更新预算错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// DELETE - 删除预算
export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: '缺少预算ID' }, { status: 400 });
    }

    const { error } = await supabase
      .from('project_budgets')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('删除预算失败:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('删除预算错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}