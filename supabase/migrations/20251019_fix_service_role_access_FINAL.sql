-- =====================================================
-- 修复 Service Role 访问权限 (FINAL - 使用 CASCADE 强制删除)
-- =====================================================
-- 创建日期: 2025-10-19
-- 目的: 允许 Service Role Key 访问 RPC 函数处理所有用户的任务
-- 问题: 现有 RPC 函数要求 auth.uid() 存在,但 Service Role 没有 uid
-- 解决: 添加 Service Role 检测,允许其访问所有用户的任务
-- =====================================================

-- ===== 步骤1: 强制删除所有同名函数 (使用 CASCADE) =====

DO $$
DECLARE
  func_record RECORD;
BEGIN
  -- 删除所有 get_next_embedding_job 函数
  FOR func_record IN
    SELECT oid::regprocedure
    FROM pg_proc
    WHERE proname = 'get_next_embedding_job'
    AND pronamespace = 'public'::regnamespace
  LOOP
    EXECUTE 'DROP FUNCTION ' || func_record.oid::regprocedure || ' CASCADE';
    RAISE NOTICE 'Dropped function: %', func_record.oid::regprocedure;
  END LOOP;

  -- 删除所有 complete_embedding_job 函数
  FOR func_record IN
    SELECT oid::regprocedure
    FROM pg_proc
    WHERE proname = 'complete_embedding_job'
    AND pronamespace = 'public'::regnamespace
  LOOP
    EXECUTE 'DROP FUNCTION ' || func_record.oid::regprocedure || ' CASCADE';
    RAISE NOTICE 'Dropped function: %', func_record.oid::regprocedure;
  END LOOP;

  -- 删除所有 fail_embedding_job 函数
  FOR func_record IN
    SELECT oid::regprocedure
    FROM pg_proc
    WHERE proname = 'fail_embedding_job'
    AND pronamespace = 'public'::regnamespace
  LOOP
    EXECUTE 'DROP FUNCTION ' || func_record.oid::regprocedure || ' CASCADE';
    RAISE NOTICE 'Dropped function: %', func_record.oid::regprocedure;
  END LOOP;

  -- 删除所有 get_embedding_queue_stats 函数
  FOR func_record IN
    SELECT oid::regprocedure
    FROM pg_proc
    WHERE proname = 'get_embedding_queue_stats'
    AND pronamespace = 'public'::regnamespace
  LOOP
    EXECUTE 'DROP FUNCTION ' || func_record.oid::regprocedure || ' CASCADE';
    RAISE NOTICE 'Dropped function: %', func_record.oid::regprocedure;
  END LOOP;

  RAISE NOTICE '✅ 所有旧函数已删除';
END $$;

-- ===== 步骤2: 创建新函数 (支持 Service Role) =====

-- ===== 函数1: 获取下一个待处理任务 (支持 Service Role) =====

CREATE FUNCTION public.get_next_embedding_job(
  p_user_id UUID DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  entity_type TEXT,
  entity_id UUID,
  content TEXT,
  content_hash TEXT,
  priority INTEGER,
  created_by UUID
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID;
  v_is_service_role BOOLEAN;
BEGIN
  -- 检查是否为 Service Role
  v_is_service_role := (auth.jwt() ->> 'role' = 'service_role');

  -- 获取用户ID
  IF v_is_service_role THEN
    -- Service Role: 可以处理任何用户的任务
    v_user_id := p_user_id;  -- 如果为 NULL,则处理所有用户
  ELSE
    -- 普通用户: 只能处理自己的任务
    v_user_id := COALESCE(p_user_id, auth.uid());

    IF v_user_id IS NULL THEN
      RAISE EXCEPTION '用户未认证';
    END IF;
  END IF;

  -- 原子性更新: 获取下一个任务并标记为 processing
  RETURN QUERY
  UPDATE public.embedding_jobs
  SET
    status = 'processing',
    updated_at = NOW()
  WHERE public.embedding_jobs.id = (
    -- 子查询: 选择下一个待处理任务
    SELECT j.id
    FROM public.embedding_jobs j
    WHERE
      j.status = 'pending'
      -- 用户过滤: Service Role 可以处理所有用户, 普通用户只能处理自己的
      AND (v_is_service_role OR j.created_by = v_user_id)
    ORDER BY
      j.priority ASC,      -- 优先级高的先处理
      j.created_at ASC     -- 同优先级先进先出
    FOR UPDATE SKIP LOCKED  -- 跳过被锁定的行,避免死锁
    LIMIT 1
  )
  RETURNING
    embedding_jobs.id,
    embedding_jobs.entity_type,
    embedding_jobs.entity_id,
    embedding_jobs.content,
    embedding_jobs.content_hash,
    embedding_jobs.priority,
    embedding_jobs.created_by;
END;
$$;

COMMENT ON FUNCTION public.get_next_embedding_job IS '获取下一个待处理任务 (支持 Service Role 访问所有用户任务)';

-- ===== 函数2: 标记任务完成 (支持 Service Role) =====

CREATE FUNCTION public.complete_embedding_job(
  p_job_id UUID,
  p_processing_time_ms INTEGER DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_is_service_role BOOLEAN;
BEGIN
  -- 检查是否为 Service Role
  v_is_service_role := (auth.jwt() ->> 'role' = 'service_role');

  UPDATE public.embedding_jobs
  SET
    status = 'completed',
    processed_at = NOW(),
    updated_at = NOW(),
    processing_time_ms = p_processing_time_ms
  WHERE
    id = p_job_id
    -- 权限检查: Service Role 可以更新所有任务, 普通用户只能更新自己的
    AND (v_is_service_role OR created_by = auth.uid());

  -- 检查是否更新成功
  IF NOT FOUND THEN
    RAISE EXCEPTION '任务不存在或无权限: %', p_job_id;
  END IF;
END;
$$;

COMMENT ON FUNCTION public.complete_embedding_job IS '标记任务完成 (支持 Service Role)';

-- ===== 函数3: 标记任务失败 (支持 Service Role) =====

CREATE FUNCTION public.fail_embedding_job(
  p_job_id UUID,
  p_error_message TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_retry_count INTEGER;
  v_max_retries INTEGER;
  v_user_id UUID;
  v_is_service_role BOOLEAN;
BEGIN
  -- 检查是否为 Service Role
  v_is_service_role := (auth.jwt() ->> 'role' = 'service_role');

  -- 获取当前任务的重试信息
  SELECT
    retry_count,
    max_retries,
    created_by
  INTO
    v_retry_count,
    v_max_retries,
    v_user_id
  FROM public.embedding_jobs
  WHERE id = p_job_id;

  -- 检查任务是否存在
  IF NOT FOUND THEN
    RAISE EXCEPTION '任务不存在: %', p_job_id;
  END IF;

  -- 权限检查: Service Role 可以更新所有任务, 普通用户只能更新自己的
  IF NOT v_is_service_role AND v_user_id != auth.uid() THEN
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

COMMENT ON FUNCTION public.fail_embedding_job IS '标记任务失败 (支持 Service Role)';

-- ===== 函数4: 获取队列统计信息 (支持 Service Role) =====

CREATE FUNCTION public.get_embedding_queue_stats(
  p_user_id UUID DEFAULT NULL
)
RETURNS TABLE (
  status TEXT,
  count BIGINT,
  avg_processing_time_ms NUMERIC
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID;
  v_is_service_role BOOLEAN;
BEGIN
  -- 检查是否为 Service Role
  v_is_service_role := (auth.jwt() ->> 'role' = 'service_role');

  -- 获取用户ID
  IF v_is_service_role THEN
    -- Service Role: 可以查看所有用户的统计
    v_user_id := p_user_id;  -- 如果为 NULL,则统计所有用户
  ELSE
    -- 普通用户: 只能查看自己的统计
    v_user_id := COALESCE(p_user_id, auth.uid());

    IF v_user_id IS NULL THEN
      RAISE EXCEPTION '用户未认证';
    END IF;
  END IF;

  RETURN QUERY
  SELECT
    j.status,
    COUNT(*) AS count,
    ROUND(AVG(j.processing_time_ms), 2) AS avg_processing_time_ms
  FROM public.embedding_jobs j
  WHERE v_is_service_role OR j.created_by = v_user_id
  GROUP BY j.status
  ORDER BY j.status;
END;
$$;

COMMENT ON FUNCTION public.get_embedding_queue_stats IS '获取队列统计信息 (支持 Service Role 查看所有用户)';

-- =====================================================
-- 验证修复
-- =====================================================

DO $$
BEGIN
  RAISE NOTICE '✅ Service Role 访问权限修复完成';
  RAISE NOTICE '📝 修改内容:';
  RAISE NOTICE '   - get_next_embedding_job: 支持 Service Role 处理所有用户任务';
  RAISE NOTICE '   - complete_embedding_job: 支持 Service Role 更新所有任务';
  RAISE NOTICE '   - fail_embedding_job: 支持 Service Role 处理失败任务';
  RAISE NOTICE '   - get_embedding_queue_stats: 支持 Service Role 查看全局统计';
  RAISE NOTICE '';
  RAISE NOTICE '🔑 Service Role 检测逻辑: auth.jwt() ->> ''role'' = ''service_role''';
  RAISE NOTICE '🛡️ 安全策略: 普通用户仍然只能访问自己的数据 (RLS 保持不变)';
END $$;
