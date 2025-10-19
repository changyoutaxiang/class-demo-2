/**
 * 临时脚本: 修复 embedding_jobs RPC 函数
 *
 * 问题: column reference "priority" is ambiguous
 * 解决: 添加表别名,明确列引用
 *
 * 运行: npx tsx scripts/apply-fix-embedding-functions.ts
 */

import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import { join } from 'path';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('❌ 缺少环境变量');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false },
});

async function applyFix() {
  console.log('🔧 开始修复 RPC 函数...\n');

  const fixSQL = `
-- 修复函数: get_next_embedding_job
CREATE OR REPLACE FUNCTION public.get_next_embedding_job(
  p_user_id UUID DEFAULT NULL
)
RETURNS TABLE (
  job_id UUID,
  entity_type TEXT,
  entity_id UUID,
  content TEXT,
  priority INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID;
BEGIN
  v_user_id := COALESCE(p_user_id, auth.uid());

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION '用户未认证';
  END IF;

  RETURN QUERY
  UPDATE public.embedding_jobs AS ej
  SET
    status = 'processing',
    updated_at = NOW()
  WHERE ej.id = (
    SELECT ej2.id
    FROM public.embedding_jobs AS ej2
    WHERE
      ej2.status = 'pending'
      AND ej2.created_by = v_user_id
    ORDER BY
      ej2.priority ASC,
      ej2.created_at ASC
    FOR UPDATE SKIP LOCKED
    LIMIT 1
  )
  RETURNING
    ej.id,
    ej.entity_type,
    ej.entity_id,
    ej.content,
    ej.priority;
END;
$$;
`;

  try {
    // Supabase JS客户端不直接支持执行原始SQL
    // 我们需要通过Supabase Dashboard或psql执行

    console.log('⚠️ 无法通过JS客户端直接执行SQL修复');
    console.log('\n请选择以下方法之一:\n');
    console.log('方法1 (推荐): Supabase Dashboard');
    console.log('1. 打开 https://supabase.com/dashboard/project/zdgszsstnijidrcmnoqj');
    console.log('2. 进入 SQL Editor');
    console.log('3. 复制以下SQL并执行:\n');
    console.log('━'.repeat(60));
    console.log(fixSQL);
    console.log('━'.repeat(60));
    console.log('\n方法2: Supabase CLI');
    console.log('echo "Y" | supabase db push\n');

  } catch (error: any) {
    console.error('❌ 执行失败:', error.message);
  }
}

applyFix().catch(console.error);
