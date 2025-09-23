import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase/client';
import { ProjectTemplate } from '@/types/template';

export async function GET() {
  try {
    // 从数据库获取自定义模板
    const { data, error } = await supabase
      .from('project_templates')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      // 如果表不存在，返回空数组
      if (error.code === '42P01') {
        return NextResponse.json({ templates: [] });
      }
      throw error;
    }

    return NextResponse.json({ templates: data || [] });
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
    const body = await request.json();
    const template: Partial<ProjectTemplate> = body;

    // 验证必需字段
    if (!template.name || !template.category || !template.structure) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // 生成唯一ID
    const id = `custom-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    // 创建完整的模板对象
    const newTemplate: ProjectTemplate = {
      id,
      name: template.name,
      description: template.description || '',
      category: template.category,
      icon: template.icon || '📁',
      color: template.color || 'blue',
      structure: template.structure,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isPublic: false,
    };

    // 由于数据库表还未创建，暂时返回模板对象并提示保存到本地
    // 在生产环境中，应该预先创建project_templates表
    return NextResponse.json(
      {
        template: newTemplate,
        warning: 'Template will be saved to local storage. Database table setup pending.'
      },
      { status: 201 }
    );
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
    const body = await request.json();
    const { id, ...updates } = body;

    if (!id) {
      return NextResponse.json(
        { error: 'Template ID is required' },
        { status: 400 }
      );
    }

    // 更新模板
    const { data, error } = await supabase
      .from('project_templates')
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return NextResponse.json({ template: data });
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
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'Template ID is required' },
        { status: 400 }
      );
    }

    // 删除模板
    const { error } = await supabase
      .from('project_templates')
      .delete()
      .eq('id', id);

    if (error) {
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