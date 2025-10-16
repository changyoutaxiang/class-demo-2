import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { ProjectTemplate } from '@/types/professional';

// GET - 获取模板列表
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category');
    const limit = parseInt(searchParams.get('limit') || '50');

    let query = supabase
      .from('project_templates')
      .select('*')
      .order('usage_count', { ascending: false })
      .limit(limit);

    if (category && category !== 'all') {
      query = query.eq('category', category);
    }

    const { data, error } = await query;

    if (error) {
      console.error('获取模板列表失败:', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    return NextResponse.json(data || []);

  } catch (error) {
    console.error('获取模板列表错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// POST - 创建新模板
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const templateData = await request.json();

    // 验证必需字段
    if (!templateData.name || !templateData.category || !templateData.typical_structure) {
      return NextResponse.json(
        { error: '缺少必需字段: name, category, typical_structure' },
        { status: 400 }
      );
    }

    // 设置默认值
    const template = {
      ...templateData,
      keywords: templateData.keywords || [],
      common_risks: templateData.common_risks || [],
      best_practices: templateData.best_practices || [],
      success_rate: templateData.success_rate || 0.8,
      usage_count: 0
    };

    const { data, error } = await supabase
      .from('project_templates')
      .insert([template])
      .select()
      .single();

    if (error) {
      console.error('创建模板失败:', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    return NextResponse.json(data, { status: 201 });

  } catch (error) {
    console.error('创建模板错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// PUT - 更新模板
export async function PUT(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: '缺少模板ID' }, { status: 400 });
    }

    const updates = await request.json();

    const { data, error } = await supabase
      .from('project_templates')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('更新模板失败:', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    return NextResponse.json(data);

  } catch (error) {
    console.error('更新模板错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// DELETE - 删除模板
export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: '缺少模板ID' }, { status: 400 });
    }

    const { error } = await supabase
      .from('project_templates')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('删除模板失败:', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    return NextResponse.json({ success: true });

  } catch (error) {
    console.error('删除模板错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}