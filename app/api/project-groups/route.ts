import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('project_groups')
      .select('id, name, description, display_order')
      .order('display_order');

    if (error) {
      console.error('获取项目组失败:', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      data: { groups: data || [] }
    });
  } catch (error) {
    console.error('获取项目组错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const body = await request.json();

    const { name, description, display_order } = body;

    if (!name) {
      return NextResponse.json({ error: '项目组名称不能为空' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('project_groups')
      .insert({
        name,
        description: description || null,
        display_order: display_order || 0
      })
      .select()
      .single();

    if (error) {
      console.error('创建项目组失败:', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      data
    }, { status: 201 });
  } catch (error) {
    console.error('创建项目组错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}