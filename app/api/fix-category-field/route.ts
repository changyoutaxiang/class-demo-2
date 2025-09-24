import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// 修复category字段类型限制
export async function POST() {
  try {
    const supabase = await createClient();

    // 执行SQL修改category字段类型
    const { data, error } = await supabase.rpc('exec_sql', {
      query: `
        -- 修改category字段类型为TEXT以支持UUID
        ALTER TABLE notebooks ALTER COLUMN category TYPE TEXT;

        -- 返回修改结果
        SELECT column_name, data_type, character_maximum_length
        FROM information_schema.columns
        WHERE table_name = 'notebooks' AND column_name = 'category';
      `
    });

    if (error) {
      console.error('SQL execution failed:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      message: 'Category field type updated successfully',
      result: data
    });

  } catch (error) {
    console.error('Fix category field error:', error);
    return NextResponse.json(
      { error: 'Failed to fix category field', details: (error as Error).message },
      { status: 500 }
    );
  }
}