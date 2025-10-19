-- =====================================================
-- 向量生成任务队列表 (Embedding Jobs Queue)
-- =====================================================
-- 创建日期: 2025-10-18
-- 目的: 实现向量生成的自动化队列系统
-- 依赖: auth.users 表必须存在
-- =====================================================

-- ==================== 创建表 ====================

CREATE TABLE IF NOT EXISTS public.embedding_jobs (
  -- ===== 主键 =====
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- ===== 任务元数据 =====
  -- 实体类型: notebook(笔记) / project(项目) / task(任务)
  entity_type TEXT NOT NULL
    CHECK (entity_type IN ('notebook', 'project', 'task')),

  -- 实体ID (外键引用对应的业务表)
  entity_id UUID NOT NULL,

  -- ===== 任务状态 =====
  -- 状态流转: pending → processing → completed
  --                      ↓
  --                   failed (可重试或永久失败)
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'completed', 'failed')),

  -- ===== 优先级 =====
  -- 1 = 最高优先级 (紧急任务)
  -- 2 = 高优先级 (新创建的实体)
  -- 3 = 普通优先级 (默认)
  -- 4 = 低优先级 (历史数据回填)
  -- 5 = 最低优先级 (批量任务)
  priority INTEGER NOT NULL DEFAULT 3
    CHECK (priority BETWEEN 1 AND 5),

  -- ===== 内容和哈希 =====
  -- 用于生成向量的文本内容
  content TEXT NOT NULL,

  -- 内容哈希 (SHA-256)
  -- 用途: 幂等性控制，避免相同内容重复生成
  content_hash TEXT NOT NULL,

  -- ===== 重试机制 =====
  -- 当前已重试次数
  retry_count INTEGER NOT NULL DEFAULT 0,

  -- 最大重试次数 (默认3次)
  max_retries INTEGER NOT NULL DEFAULT 3,

  -- 最后一次错误信息
  last_error TEXT,

  -- ===== 时间戳 =====
  -- 任务创建时间
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- 任务最后更新时间
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- 任务处理完成时间 (完成或失败时设置)
  processed_at TIMESTAMPTZ,

  -- ===== 性能追踪 =====
  -- 处理耗时 (毫秒)
  -- 用于性能分析和监控
  processing_time_ms INTEGER,

  -- ===== 创建者 =====
  -- 关联用户ID (级联删除)
  created_by UUID NOT NULL
    REFERENCES auth.users(id) ON DELETE CASCADE,

  -- ===== 唯一性约束 =====
  -- 防止同一实体的相同内容重复入队
  -- 组合: (实体类型, 实体ID, 内容哈希) 必须唯一
  CONSTRAINT unique_entity_content
    UNIQUE (entity_type, entity_id, content_hash)
);

-- ===== 添加表注释 =====
COMMENT ON TABLE public.embedding_jobs IS '向量生成任务队列表';
COMMENT ON COLUMN public.embedding_jobs.entity_type IS '实体类型 (notebook/project/task)';
COMMENT ON COLUMN public.embedding_jobs.entity_id IS '实体主键ID';
COMMENT ON COLUMN public.embedding_jobs.status IS '任务状态 (pending/processing/completed/failed)';
COMMENT ON COLUMN public.embedding_jobs.priority IS '优先级 (1最高, 5最低)';
COMMENT ON COLUMN public.embedding_jobs.content_hash IS 'SHA-256内容哈希，用于幂等性';
COMMENT ON COLUMN public.embedding_jobs.retry_count IS '当前重试次数';
COMMENT ON COLUMN public.embedding_jobs.max_retries IS '最大重试次数';
COMMENT ON COLUMN public.embedding_jobs.processing_time_ms IS '处理耗时 (毫秒)';

-- ==================== 创建索引 ====================

-- 索引1: 状态索引 (仅索引未完成的任务)
-- 用途: 快速查找待处理和处理中的任务
CREATE INDEX idx_embedding_jobs_status
  ON public.embedding_jobs(status)
  WHERE status IN ('pending', 'processing');

-- 索引2: 优先级+时间索引 (仅索引待处理任务)
-- 用途: 按优先级和创建时间排序获取下一个任务
CREATE INDEX idx_embedding_jobs_priority
  ON public.embedding_jobs(priority, created_at)
  WHERE status = 'pending';

-- 索引3: 实体关联索引
-- 用途: 根据实体类型和ID查询任务
CREATE INDEX idx_embedding_jobs_entity
  ON public.embedding_jobs(entity_type, entity_id);

-- 索引4: 创建者索引 (用于 RLS 策略)
CREATE INDEX idx_embedding_jobs_created_by
  ON public.embedding_jobs(created_by);

-- ==================== RLS 策略 ====================

-- 启用行级安全
ALTER TABLE public.embedding_jobs ENABLE ROW LEVEL SECURITY;

-- 策略1: 用户只能查看自己的任务
CREATE POLICY "用户只能查看自己的任务"
  ON public.embedding_jobs
  FOR SELECT
  USING (auth.uid() = created_by);

-- 策略2: 用户只能插入自己的任务
CREATE POLICY "用户只能插入自己的任务"
  ON public.embedding_jobs
  FOR INSERT
  WITH CHECK (auth.uid() = created_by);

-- 策略3: 用户只能更新自己的任务
CREATE POLICY "用户只能更新自己的任务"
  ON public.embedding_jobs
  FOR UPDATE
  USING (auth.uid() = created_by);

-- 策略4: 用户只能删除自己的任务
CREATE POLICY "用户只能删除自己的任务"
  ON public.embedding_jobs
  FOR DELETE
  USING (auth.uid() = created_by);

-- ==================== RPC 函数 ====================

-- ===== 函数1: 获取下一个待处理任务 =====
-- 功能: 原子性地获取并锁定下一个待处理任务
-- 排序: 优先级 ASC, 创建时间 ASC (优先级高的先处理，同优先级先进先出)
-- 并发: 使用 FOR UPDATE SKIP LOCKED 避免死锁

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
  -- 获取用户ID (优先使用参数，否则使用当前认证用户)
  v_user_id := COALESCE(p_user_id, auth.uid());

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION '用户未认证';
  END IF;

  -- 原子性更新: 获取下一个任务并标记为 processing
  RETURN QUERY
  UPDATE public.embedding_jobs
  SET
    status = 'processing',
    updated_at = NOW()
  WHERE id = (
    -- 子查询: 选择下一个待处理任务
    SELECT id
    FROM public.embedding_jobs
    WHERE
      status = 'pending'
      AND created_by = v_user_id
    ORDER BY
      priority ASC,      -- 优先级高的先处理
      created_at ASC     -- 同优先级先进先出
    FOR UPDATE SKIP LOCKED  -- 跳过被锁定的行，避免死锁
    LIMIT 1
  )
  RETURNING
    embedding_jobs.id,
    embedding_jobs.entity_type,
    embedding_jobs.entity_id,
    embedding_jobs.content,
    embedding_jobs.priority;
END;
$$;

COMMENT ON FUNCTION public.get_next_embedding_job IS '获取下一个待处理任务 (按优先级和创建时间排序)';

-- ===== 函数2: 标记任务完成 =====
-- 功能: 更新任务状态为已完成，记录处理时间

CREATE OR REPLACE FUNCTION public.complete_embedding_job(
  p_job_id UUID,
  p_processing_time_ms INTEGER DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.embedding_jobs
  SET
    status = 'completed',
    processed_at = NOW(),
    updated_at = NOW(),
    processing_time_ms = p_processing_time_ms
  WHERE
    id = p_job_id
    AND created_by = auth.uid();  -- 安全检查: 只能更新自己的任务

  -- 检查是否更新成功
  IF NOT FOUND THEN
    RAISE EXCEPTION '任务不存在或无权限: %', p_job_id;
  END IF;
END;
$$;

COMMENT ON FUNCTION public.complete_embedding_job IS '标记任务完成并记录处理时间';

-- ===== 函数3: 标记任务失败 (支持自动重试) =====
-- 功能:
--   - 如果重试次数 < 最大重试次数: 重置为 pending (自动重试)
--   - 否则: 标记为永久失败

CREATE OR REPLACE FUNCTION public.fail_embedding_job(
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
BEGIN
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

  -- 安全检查: 只能更新自己的任务
  IF v_user_id != auth.uid() THEN
    RAISE EXCEPTION '无权限更新此任务: %', p_job_id;
  END IF;

  -- 判断是否需要重试
  IF v_retry_count < v_max_retries THEN
    -- 重试: 重置为 pending，增加重试次数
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

COMMENT ON FUNCTION public.fail_embedding_job IS '标记任务失败，支持自动重试 (最多3次)';

-- ===== 函数4: 获取队列统计信息 =====
-- 功能: 返回队列中各状态的任务数量

CREATE OR REPLACE FUNCTION public.get_embedding_queue_stats(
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
BEGIN
  -- 获取用户ID
  v_user_id := COALESCE(p_user_id, auth.uid());

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION '用户未认证';
  END IF;

  RETURN QUERY
  SELECT
    j.status,
    COUNT(*) AS count,
    ROUND(AVG(j.processing_time_ms), 2) AS avg_processing_time_ms
  FROM public.embedding_jobs j
  WHERE j.created_by = v_user_id
  GROUP BY j.status
  ORDER BY j.status;
END;
$$;

COMMENT ON FUNCTION public.get_embedding_queue_stats IS '获取队列统计信息 (按用户)';

-- ==================== 初始化完成 ====================

-- 验证表创建
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
    AND table_name = 'embedding_jobs'
  ) THEN
    RAISE NOTICE '✅ embedding_jobs 表创建成功';
  ELSE
    RAISE EXCEPTION '❌ embedding_jobs 表创建失败';
  END IF;
END $$;

-- 验证索引创建
DO $$
DECLARE
  index_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO index_count
  FROM pg_indexes
  WHERE tablename = 'embedding_jobs'
  AND schemaname = 'public';

  IF index_count >= 4 THEN
    RAISE NOTICE '✅ 索引创建成功 (共 % 个)', index_count;
  ELSE
    RAISE WARNING '⚠️ 索引数量不足 (预期4个, 实际 % 个)', index_count;
  END IF;
END $$;

-- 验证 RPC 函数创建
DO $$
DECLARE
  function_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO function_count
  FROM pg_proc p
  JOIN pg_namespace n ON p.pronamespace = n.oid
  WHERE n.nspname = 'public'
  AND p.proname IN (
    'get_next_embedding_job',
    'complete_embedding_job',
    'fail_embedding_job',
    'get_embedding_queue_stats'
  );

  IF function_count >= 4 THEN
    RAISE NOTICE '✅ RPC 函数创建成功 (共 % 个)', function_count;
  ELSE
    RAISE WARNING '⚠️ RPC 函数数量不足 (预期4个, 实际 % 个)', function_count;
  END IF;
END $$;

-- ==================== 迁移完成 ====================
-- 下一步: 运行测试脚本验证功能
-- 测试命令: npx tsx scripts/test-embedding-jobs.ts
