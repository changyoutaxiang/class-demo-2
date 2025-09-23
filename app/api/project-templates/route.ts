import { NextRequest, NextResponse } from 'next/server';
import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { ProjectTemplate } from '@/types/template';

export async function GET() {
  try {
    const supabase = createRouteHandlerClient({ cookies });

    // 获取当前用户（可选，用于过滤）
    const { data: { user } } = await supabase.auth.getUser();

    // 从数据库获取模板
    // RLS 策略会自动过滤，只返回用户可见的模板
    const { data, error } = await supabase
      .from('project_templates')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Database error:', error);
      throw error;
    }

    // 转换数据格式以匹配前端期望的格式
    const templates = data?.map(row => ({
      id: row.id,
      name: row.name,
      description: row.description || '',
      category: row.category,
      icon: row.icon || '📁',
      color: row.color || 'blue',
      structure: row.structure,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      isPublic: row.is_public,
      createdBy: row.created_by
    })) || [];

    return NextResponse.json({ templates });
  } catch (error) {
    console.error('Error fetching templates:', error);
    return NextResponse.json(
      { error: 'Failed to fetch templates' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = createRouteHandlerClient({ cookies });
    const body = await request.json();
    const template: Partial<ProjectTemplate> = body;

    // 验证必需字段
    if (!template.name || !template.category || !template.structure) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // 获取当前用户
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    // 生成唯一ID
    const id = `custom-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    // 插入到数据库
    const { data, error } = await supabase
      .from('project_templates')
      .insert({
        id,
        name: template.name,
        description: template.description || '',
        category: template.category,
        icon: template.icon || '📁',
        color: template.color || 'blue',
        structure: template.structure,
        is_public: false,
        created_by: user.id
      })
      .select()
      .single();

    if (error) {
      console.error('Database error:', error);
      throw error;
    }

    // 转换为前端期望的格式
    const newTemplate: ProjectTemplate = {
      id: data.id,
      name: data.name,
      description: data.description || '',
      category: data.category,
      icon: data.icon,
      color: data.color,
      structure: data.structure,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
      isPublic: data.is_public,
    };

    return NextResponse.json({ template: newTemplate }, { status: 201 });
  } catch (error) {
    console.error('Error creating template:', error);
    return NextResponse.json(
      { error: 'Failed to create template' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const supabase = createRouteHandlerClient({ cookies });
    const body = await request.json();
    const { id, ...updates } = body;

    if (!id) {
      return NextResponse.json(
        { error: 'Template ID is required' },
        { status: 400 }
      );
    }

    // 获取当前用户
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    // 更新模板（RLS 策略会确保只能更新自己的模板）
    const { data, error } = await supabase
      .from('project_templates')
      .update({
        name: updates.name,
        description: updates.description,
        category: updates.category,
        icon: updates.icon,
        color: updates.color,
        structure: updates.structure,
        is_public: updates.isPublic,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Database error:', error);
      throw error;
    }

    // 转换为前端期望的格式
    const updatedTemplate = {
      id: data.id,
      name: data.name,
      description: data.description || '',
      category: data.category,
      icon: data.icon,
      color: data.color,
      structure: data.structure,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
      isPublic: data.is_public,
    };

    return NextResponse.json({ template: updatedTemplate });
  } catch (error) {
    console.error('Error updating template:', error);
    return NextResponse.json(
      { error: 'Failed to update template' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const supabase = createRouteHandlerClient({ cookies });
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'Template ID is required' },
        { status: 400 }
      );
    }

    // 获取当前用户
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    // 删除模板（RLS 策略会确保只能删除自己的模板）
    const { error } = await supabase
      .from('project_templates')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Database error:', error);
      throw error;
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting template:', error);
    return NextResponse.json(
      { error: 'Failed to delete template' },
      { status: 500 }
    );
  }
}