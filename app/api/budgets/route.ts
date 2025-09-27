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

    // 生成预算编号（格式：BUD-年月-序号）
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const yearMonth = `${year}${month}`;

    // 获取当月已有的预算数量来生成序号
    const { data: existingBudgets } = await supabase
      .from('project_budgets')
      .select('budget_id')
      .like('budget_id', `BUD-${yearMonth}-%`)
      .order('created_at', { ascending: false });

    let nextSeq = 1;
    if (existingBudgets && existingBudgets.length > 0) {
      // 从现有编号中提取最大序号
      const seqNumbers = existingBudgets
        .map(b => {
          const match = b.budget_id?.match(/BUD-\d{6}-(\d{3})/);
          return match ? parseInt(match[1]) : 0;
        })
        .filter(seq => seq > 0);

      if (seqNumbers.length > 0) {
        nextSeq = Math.max(...seqNumbers) + 1;
      }
    }

    const budgetId = `BUD-${yearMonth}-${String(nextSeq).padStart(3, '0')}`;

    // 如果没有提供预算名称，获取项目名称作为预算名称
    let budgetName = body.budget_name;
    if (!budgetName && body.project_id) {
      const { data: project } = await supabase
        .from('projects')
        .select('name')
        .eq('id', body.project_id)
        .single();

      if (project) {
        budgetName = project.name;
      }
    }

    const { data, error } = await supabase
      .from('project_budgets')
      .insert([{
        ...body,
        budget_id: budgetId,
        budget_name: budgetName || body.budget_name,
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

    // 检查是否需要生成编号（用于修复没有编号的旧数据）
    const { data: existingBudget } = await supabase
      .from('project_budgets')
      .select('budget_id, project_id')
      .eq('id', id)
      .single();

    const updateData = { ...body };

    if (existingBudget && !existingBudget.budget_id) {
      // 生成新的编号
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const yearMonth = `${year}${month}`;

      const { data: monthBudgets } = await supabase
        .from('project_budgets')
        .select('budget_id')
        .like('budget_id', `BUD-${yearMonth}-%`)
        .order('created_at', { ascending: false });

      let nextSeq = 1;
      if (monthBudgets && monthBudgets.length > 0) {
        const seqNumbers = monthBudgets
          .map(b => {
            const match = b.budget_id?.match(/BUD-\d{6}-(\d{3})/);
            return match ? parseInt(match[1]) : 0;
          })
          .filter(seq => seq > 0);

        if (seqNumbers.length > 0) {
          nextSeq = Math.max(...seqNumbers) + 1;
        }
      }

      updateData.budget_id = `BUD-${yearMonth}-${String(nextSeq).padStart(3, '0')}`;
    }

    const { data, error } = await supabase
      .from('project_budgets')
      .update(updateData)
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