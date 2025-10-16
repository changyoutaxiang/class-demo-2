import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';

// DELETE - 清空所有预算记录（用于测试）
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient();

    // 删除所有project_budgets记录
    const { error } = await supabase
      .from('project_budgets')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000'); // 删除所有记录

    if (error) {
      console.error('清空预算记录失败:', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    return NextResponse.json({
      message: '所有预算记录已清空',
      success: true
    });
  } catch (error) {
    console.error('清空预算错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}