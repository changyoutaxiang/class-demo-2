import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { ThreePointEstimate } from '@/types/professional';

// GET - 获取三点估算列表
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const taskId = searchParams.get('task_id');
    const subtaskId = searchParams.get('subtask_id');

    let query = supabase
      .from('three_point_estimates')
      .select('*')
      .order('created_at', { ascending: false });

    if (taskId && taskId !== 'all') {
      query = query.eq('task_id', taskId);
    }

    if (subtaskId && subtaskId !== 'all') {
      query = query.eq('subtask_id', subtaskId);
    }

    const { data, error } = await query;

    if (error) {
      console.error('获取三点估算列表失败:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data || []);
  } catch (error) {
    console.error('获取三点估算列表错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// POST - 创建新的三点估算
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const body = await request.json();

    // 计算PERT公式值
    const { optimistic, most_likely, pessimistic } = body;

    // 期望时间 (TE) = (O + 4M + P) / 6
    const expected = (optimistic + 4 * most_likely + pessimistic) / 6;

    // 标准差 (σ) = (P - O) / 6
    const standard_deviation = (pessimistic - optimistic) / 6;

    // 方差 (σ²)
    const variance = Math.pow(standard_deviation, 2);

    const estimateData = {
      ...body,
      expected: Number(expected.toFixed(2)),
      standard_deviation: Number(standard_deviation.toFixed(2)),
      variance: Number(variance.toFixed(2)),
      confidence_level: body.confidence_level || 68, // 默认68%置信水平
    };

    const { data, error } = await supabase
      .from('three_point_estimates')
      .insert([estimateData])
      .select()
      .single();

    if (error) {
      console.error('创建三点估算失败:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    console.error('创建三点估算错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// PUT - 更新三点估算
export async function PUT(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: '缺少估算ID' }, { status: 400 });
    }

    const body = await request.json();

    // 重新计算PERT公式值
    if (body.optimistic !== undefined || body.most_likely !== undefined || body.pessimistic !== undefined) {
      const { data: current } = await supabase
        .from('three_point_estimates')
        .select('optimistic, most_likely, pessimistic')
        .eq('id', id)
        .single();

      if (current) {
        const optimistic = body.optimistic ?? current.optimistic;
        const most_likely = body.most_likely ?? current.most_likely;
        const pessimistic = body.pessimistic ?? current.pessimistic;

        const expected = (optimistic + 4 * most_likely + pessimistic) / 6;
        const standard_deviation = (pessimistic - optimistic) / 6;
        const variance = Math.pow(standard_deviation, 2);

        body.expected = Number(expected.toFixed(2));
        body.standard_deviation = Number(standard_deviation.toFixed(2));
        body.variance = Number(variance.toFixed(2));
      }
    }

    const { data, error } = await supabase
      .from('three_point_estimates')
      .update(body)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('更新三点估算失败:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('更新三点估算错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// DELETE - 删除三点估算
export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: '缺少估算ID' }, { status: 400 });
    }

    const { error } = await supabase
      .from('three_point_estimates')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('删除三点估算失败:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('删除三点估算错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}