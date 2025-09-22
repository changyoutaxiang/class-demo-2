import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { ResourceAllocation } from '@/types/professional';

// GET - 获取资源分配列表
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('project_id');
    const resourceId = searchParams.get('resource_id');

    let query = supabase
      .from('resource_allocations')
      .select(`
        *,
        resource:resources(*)
      `)
      .order('created_at', { ascending: false });

    if (projectId && projectId !== 'all') {
      query = query.eq('project_id', projectId);
    }

    if (resourceId && resourceId !== 'all') {
      query = query.eq('resource_id', resourceId);
    }

    const { data, error } = await query;

    if (error) {
      console.error('获取资源分配列表失败:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data || []);
  } catch (error) {
    console.error('获取资源分配列表错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// POST - 创建新资源分配
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const body = await request.json();

    // 计算利用率
    const { data: resource } = await supabase
      .from('resources')
      .select('availability_hours')
      .eq('id', body.resource_id)
      .single();

    if (!resource) {
      return NextResponse.json({ error: '资源不存在' }, { status: 404 });
    }

    // 计算分配时间段的工作日数
    const startDate = new Date(body.start_date);
    const endDate = new Date(body.end_date);
    const timeDiff = endDate.getTime() - startDate.getTime();
    const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24)) + 1;
    const workDays = Math.ceil(daysDiff * (5/7)); // 假设工作日占比5/7

    const totalAvailableHours = workDays * (resource.availability_hours / 5); // 假设周5工作制
    const utilizationRate = totalAvailableHours > 0
      ? Math.min((body.allocated_hours / totalAvailableHours) * 100, 100)
      : 0;

    const { data, error } = await supabase
      .from('resource_allocations')
      .insert([{
        ...body,
        utilization_rate: utilizationRate
      }])
      .select(`
        *,
        resource:resources(*)
      `)
      .single();

    if (error) {
      console.error('创建资源分配失败:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    console.error('创建资源分配错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// PUT - 更新资源分配
export async function PUT(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: '缺少分配ID' }, { status: 400 });
    }

    const body = await request.json();

    // 重新计算利用率
    if (body.allocated_hours || body.start_date || body.end_date) {
      const { data: allocation } = await supabase
        .from('resource_allocations')
        .select(`
          *,
          resource:resources(availability_hours)
        `)
        .eq('id', id)
        .single();

      if (allocation && allocation.resource) {
        const startDate = new Date(body.start_date || allocation.start_date);
        const endDate = new Date(body.end_date || allocation.end_date);
        const timeDiff = endDate.getTime() - startDate.getTime();
        const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24)) + 1;
        const workDays = Math.ceil(daysDiff * (5/7));

        const totalAvailableHours = workDays * (allocation.resource.availability_hours / 5);
        const allocatedHours = body.allocated_hours || allocation.allocated_hours;
        const utilizationRate = totalAvailableHours > 0
          ? Math.min((allocatedHours / totalAvailableHours) * 100, 100)
          : 0;

        body.utilization_rate = utilizationRate;
      }
    }

    const { data, error } = await supabase
      .from('resource_allocations')
      .update(body)
      .eq('id', id)
      .select(`
        *,
        resource:resources(*)
      `)
      .single();

    if (error) {
      console.error('更新资源分配失败:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('更新资源分配错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// DELETE - 删除资源分配
export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: '缺少分配ID' }, { status: 400 });
    }

    const { error } = await supabase
      .from('resource_allocations')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('删除资源分配失败:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('删除资源分配错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}