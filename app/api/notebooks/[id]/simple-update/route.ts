import { logger } from '@/lib/utils/logger';
import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';

// 简化的记事本更新API，绕过版本功能
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    if (!id || id === 'undefined' || id === 'null') {
      return NextResponse.json({ error: 'Invalid notebook ID' }, { status: 400 });
    }

    const supabase = await createClient();
    const body = await request.json();

    // 只更新标题、内容和类型，不涉及版本
    const { data, error } = await supabase
      .from('notebooks')
      .update({
        title: body.title,
        content: body.content,
        type: body.type,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      logger.error('Error updating notebook (simple):', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    return NextResponse.json(data);

  } catch (error) {
    logger.error('Unexpected error (simple):', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}