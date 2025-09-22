import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { ProjectRisk } from '@/types/professional';

// GET - 获取风险列表
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('project_id');

    let query = supabase
      .from('project_risks')
      .select('*')
      .order('risk_score', { ascending: false });

    if (projectId && projectId !== 'all') {
      query = query.eq('project_id', projectId);
    }

    const { data, error } = await query;

    if (error) {
      console.error('获取风险列表失败:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data || []);
  } catch (error) {
    console.error('获取风险列表错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// POST - 创建新风险
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const body = await request.json();

    // 生成风险编号
    const { data: existingRisks } = await supabase
      .from('project_risks')
      .select('risk_id')
      .eq('project_id', body.project_id)
      .order('risk_id', { ascending: false })
      .limit(1);

    let nextRiskNumber = 1;
    if (existingRisks && existingRisks.length > 0) {
      const lastRiskId = existingRisks[0].risk_id;
      const lastNumber = parseInt(lastRiskId.replace('R', ''));
      nextRiskNumber = lastNumber + 1;
    }

    const riskId = `R${String(nextRiskNumber).padStart(3, '0')}`;

    const { data, error } = await supabase
      .from('project_risks')
      .insert([{
        ...body,
        risk_id: riskId,
        status: body.status || 'identified'
      }])
      .select()
      .single();

    if (error) {
      console.error('创建风险失败:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    console.error('创建风险错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// PUT - 更新风险
export async function PUT(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: '缺少风险ID' }, { status: 400 });
    }

    const body = await request.json();
    const { data, error } = await supabase
      .from('project_risks')
      .update(body)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('更新风险失败:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('更新风险错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// DELETE - 删除风险
export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: '缺少风险ID' }, { status: 400 });
    }

    const { error } = await supabase
      .from('project_risks')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('删除风险失败:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('删除风险错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}