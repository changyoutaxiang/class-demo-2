/**
 * 通过 psql 执行 SQL 修复
 *
 * 运行: npx tsx scripts/execute-sql-fix.ts
 */

import { execSync } from 'child_process';

const fixSQL = `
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
AS $\$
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
$\$;

SELECT '✅ RPC 函数已修复' AS result;
`;

async function main() {
  console.log('🔧 通过 Supabase CLI 执行 SQL 修复...\n');

  try {
    // 使用 Supabase CLI 的 db execute 命令
    const result = execSync(
      `supabase db execute "${fixSQL.replace(/"/g, '\\"')}"`,
      { encoding: 'utf-8', cwd: process.cwd() }
    );

    console.log(result);
    console.log('\n✅ 修复成功!');
  } catch (error: any) {
    console.error('❌ 执行失败:', error.message);
    console.log('\n请手动执行以下SQL (在 Supabase Dashboard → SQL Editor):\n');
    console.log('━'.repeat(80));
    console.log(fixSQL);
    console.log('━'.repeat(80));
  }
}

main();
