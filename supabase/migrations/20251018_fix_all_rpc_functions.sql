-- =====================================================
-- 修复所有 RPC 函数 - 支持 Service Role 调用
-- =====================================================
-- 创建日期: 2025-10-18
-- 问题: 使用 Service Role Key 时 auth.uid() 返回 NULL
-- 解决: 所有函数支持传入 p_user_id 参数
-- =====================================================

-- ===== 函数2: 标记任务完成 (修复版本) =====

CREATE OR REPLACE FUNCTION public.complete_embedding_job(
  p_job_id UUID,
  p_processing_time_ms INTEGER DEFAULT NULL,
  p_user_id UUID DEFAULT NULL  -- 新增参数
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID;
BEGIN
  -- 获取用户ID (优先使用参数,否则使用当前认证用户)
  v_user_id := COALESCE(p_user_id, auth.uid());

  -- 如果两者都为NULL,则不进行用户检查 (Service Role模式)
  IF v_user_id IS NOT NULL THEN
    -- 有用户上下文: 进行权限检查
    UPDATE public.embedding_jobs
    SET
      status = 'completed',
      processed_at = NOW(),
      updated_at = NOW(),
      processing_time_ms = p_processing_time_ms
    WHERE
      id = p_job_id
      AND created_by = v_user_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION '任务不存在或无权限: %', p_job_id;
    END IF;
  ELSE
    -- Service Role模式: 跳过用户检查
    UPDATE public.embedding_jobs
    SET
      status = 'completed',
      processed_at = NOW(),
      updated_at = NOW(),
      processing_time_ms = p_processing_time_ms
    WHERE id = p_job_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION '任务不存在: %', p_job_id;
    END IF;
  END IF;
END;
$$;

COMMENT ON FUNCTION public.complete_embedding_job IS '标记任务完成 - 支持 Service Role 调用';

-- ===== 函数3: 标记任务失败 (修复版本) =====

CREATE OR REPLACE FUNCTION public.fail_embedding_job(
  p_job_id UUID,
  p_error_message TEXT DEFAULT NULL,
  p_user_id UUID DEFAULT NULL  -- 新增参数
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_retry_count INTEGER;
  v_max_retries INTEGER;
  v_created_by UUID;
  v_user_id UUID;
BEGIN
  -- 获取用户ID
  v_user_id := COALESCE(p_user_id, auth.uid());

  -- 获取任务信息
  SELECT
    retry_count,
    max_retries,
    created_by
  INTO
    v_retry_count,
    v_max_retries,
    v_created_by
  FROM public.embedding_jobs
  WHERE id = p_job_id;

  -- 检查任务是否存在
  IF NOT FOUND THEN
    RAISE EXCEPTION '任务不存在: %', p_job_id;
  END IF;

  -- 权限检查 (如果有用户上下文)
  IF v_user_id IS NOT NULL AND v_created_by != v_user_id THEN
    RAISE EXCEPTION '无权限更新此任务: %', p_job_id;
  END IF;

  -- 判断是否需要重试
  IF v_retry_count < v_max_retries THEN
    -- 重试: 重置为 pending, 增加重试次数
    UPDATE public.embedding_jobs
    SET
      status = 'pending',
      retry_count = retry_count + 1,
      last_error = p_error_message,
      updated_at = NOW()
    WHERE id = p_job_id;

    RAISE NOTICE '任务将重试 (当前: %, 最大: %): %',
      v_retry_count + 1, v_max_retries, p_job_id;
  ELSE
    -- 永久失败: 不再重试
    UPDATE public.embedding_jobs
    SET
      status = 'failed',
      last_error = p_error_message,
      processed_at = NOW(),
      updated_at = NOW()
    WHERE id = p_job_id;

    RAISE NOTICE '任务永久失败 (已重试 % 次): %',
      v_max_retries, p_job_id;
  END IF;
END;
$$;

COMMENT ON FUNCTION public.fail_embedding_job IS '标记任务失败 - 支持 Service Role 调用';

-- ===== 验证修复 =====

DO $$
BEGIN
  RAISE NOTICE '✅ RPC 函数已修复:';
  RAISE NOTICE '  - complete_embedding_job (支持 p_user_id 参数)';
  RAISE NOTICE '  - fail_embedding_job (支持 p_user_id 参数)';
END $$;

SELECT '✅ 所有 RPC 函数已修复' AS result;
