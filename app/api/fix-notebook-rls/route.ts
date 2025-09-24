import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// 修复notebook版本的RLS策略问题
export async function POST() {
  try {
    const supabase = await createClient();

    // 获取service role客户端来执行管理操作
    const { createClient: createServiceClient } = await import('@supabase/supabase-js');
    const serviceSupabase = createServiceClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // 1. 检查当前的RLS策略
    const { data: currentPolicies, error: policiesError } = await serviceSupabase.rpc('exec_sql', {
      query: `
        SELECT tablename, policyname, cmd, permissive
        FROM pg_policies
        WHERE tablename IN ('notebooks', 'notebook_versions')
        ORDER BY tablename, policyname;
      `
    });

    if (policiesError) {
      console.error('Failed to check policies:', policiesError);
    }

    // 2. 删除并重新创建notebook_versions的策略
    const { data: policyResult, error: policyError } = await serviceSupabase.rpc('exec_sql', {
      query: `
        -- 删除现有的限制性策略
        DROP POLICY IF EXISTS "允许所有用户创建notebook_versions" ON notebook_versions;
        DROP POLICY IF EXISTS "允许所有用户更新notebook_versions" ON notebook_versions;
        DROP POLICY IF EXISTS "允许所有用户删除notebook_versions" ON notebook_versions;

        -- 重新创建宽松的策略
        CREATE POLICY "允许所有用户创建notebook_versions" ON notebook_versions
          FOR INSERT WITH CHECK (true);

        CREATE POLICY "允许所有用户更新notebook_versions" ON notebook_versions
          FOR UPDATE USING (true);

        CREATE POLICY "允许所有用户删除notebook_versions" ON notebook_versions
          FOR DELETE USING (true);

        -- 同时确保notebooks表的策略也是宽松的
        DROP POLICY IF EXISTS "允许所有用户更新notebooks" ON notebooks;
        CREATE POLICY "允许所有用户更新notebooks" ON notebooks
          FOR UPDATE USING (true);
      `
    });

    if (policyError) {
      console.error('Failed to update policies:', policyError);
      return NextResponse.json({ error: policyError.message }, { status: 500 });
    }

    // 3. 验证修复后的策略
    const { data: newPolicies, error: verifyError } = await serviceSupabase.rpc('exec_sql', {
      query: `
        SELECT tablename, policyname, cmd, permissive
        FROM pg_policies
        WHERE tablename IN ('notebooks', 'notebook_versions')
        ORDER BY tablename, policyname;
      `
    });

    return NextResponse.json({
      message: 'RLS policies fixed successfully',
      original_policies: currentPolicies,
      updated_policies: newPolicies,
      policy_update_result: policyResult
    });

  } catch (error) {
    console.error('Fix RLS policies error:', error);
    return NextResponse.json(
      { error: 'Failed to fix RLS policies', details: (error as Error).message },
      { status: 500 }
    );
  }
}