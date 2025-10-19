-- =====================================================
-- 修复向量任务队列 RPC 函数 (Fix Embedding Job Functions)
-- =====================================================
-- 创建日期: 2025-10-18
-- 目的: 修复列引用歧义问题
-- 问题: "column reference 'priority' is ambiguous"
-- =====================================================

-- ===== 重新创建函数1: 获取下一个待处理任务 (修复列引用) =====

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
  -- 获取用户ID (优先使用参数,否则使用当前认证用户)
  v_user_id := COALESCE(p_user_id, auth.uid());

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION '用户未认证';
  END IF;

  -- 原子性更新: 获取下一个任务并标记为 processing
  RETURN QUERY
  UPDATE public.embedding_jobs AS ej
  SET
    status = 'processing',
    updated_at = NOW()
  WHERE ej.id = (
    -- 子查询: 选择下一个待处理任务
    SELECT ej2.id
    FROM public.embedding_jobs AS ej2
    WHERE
      ej2.status = 'pending'
      AND ej2.created_by = v_user_id
    ORDER BY
      ej2.priority ASC,      -- 优先级高的先处理
      ej2.created_at ASC     -- 同优先级先进先出
    FOR UPDATE SKIP LOCKED   -- 跳过被锁定的行,避免死锁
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

COMMENT ON FUNCTION public.get_next_embedding_job IS '获取下一个待处理任务 (按优先级和创建时间排序) - 已修复列引用歧义';

-- ===== 验证修复 =====

DO $$
BEGIN
  RAISE NOTICE '✅ RPC 函数已重新创建: get_next_embedding_job';
END $$;
