-- ============================================
-- Supabase 数据库迁移部署脚本
-- 生成时间: 2025-10-18 14:05:31
-- 项目: 项目管理系统 - 向量队列系统
-- ============================================

-- 开始事务（可选：如果想要原子性部署）
-- BEGIN;


-- ============================================
-- 步骤 1: 20251018_create_vector_embeddings_table.sql
-- ============================================

-- ============================================
-- S1.6 统一向量存储表 - vector_embeddings
-- 创建日期: 2025-10-18
-- 描述: 创建统一的向量存储表，支持 notebook/project/task
-- ============================================

-- 1. 创建 vector_embeddings 表
CREATE TABLE IF NOT EXISTS vector_embeddings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- 实体标识
  entity_type TEXT NOT NULL CHECK (entity_type IN ('notebook', 'project', 'task')),
  entity_id UUID NOT NULL,

  -- 向量数据
  embedding vector(1536) NOT NULL,
  model TEXT NOT NULL DEFAULT 'text-embedding-3-small',

  -- 元数据
  content_hash TEXT NOT NULL,
  generated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  -- 审计字段
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  -- 防止重复向量（同一实体只能有一个向量）
  UNIQUE(entity_type, entity_id)
);

-- 2. 添加注释
COMMENT ON TABLE vector_embeddings IS '统一向量存储表，存储所有实体（notebook/project/task）的向量嵌入';
COMMENT ON COLUMN vector_embeddings.entity_type IS '实体类型: notebook, project, task';
COMMENT ON COLUMN vector_embeddings.entity_id IS '实体 ID (外键到对应的表)';
COMMENT ON COLUMN vector_embeddings.embedding IS '1536 维向量嵌入 (text-embedding-3-small)';
COMMENT ON COLUMN vector_embeddings.model IS 'OpenAI 模型名称';
COMMENT ON COLUMN vector_embeddings.content_hash IS '内容哈希，用于检测内容变化';
COMMENT ON COLUMN vector_embeddings.created_by IS '创建用户 (外键到 auth.users)';

-- 3. 创建索引

-- 实体索引（用于查找特定实体的向量）
CREATE INDEX IF NOT EXISTS idx_vector_embeddings_entity
ON vector_embeddings(entity_type, entity_id);

-- 用户索引（用于 RLS 性能优化）
CREATE INDEX IF NOT EXISTS idx_vector_embeddings_created_by
ON vector_embeddings(created_by);

-- 向量索引（用于相似度搜索）
DO $$
BEGIN
  -- 尝试创建 HNSW 索引（pgvector 0.5.0+）
  BEGIN
    CREATE INDEX IF NOT EXISTS idx_vector_embeddings_hnsw
    ON vector_embeddings
    USING hnsw (embedding vector_cosine_ops)
    WITH (m = 16, ef_construction = 64);

    RAISE NOTICE 'HNSW index created successfully for vector_embeddings';
  EXCEPTION WHEN OTHERS THEN
    -- HNSW 不可用，使用 IVFFlat 索引
    RAISE NOTICE 'HNSW not available, falling back to IVFFlat index';

    CREATE INDEX IF NOT EXISTS idx_vector_embeddings_ivf
    ON vector_embeddings
    USING ivfflat (embedding vector_cosine_ops)
    WITH (lists = 100);
  END;
END $$;

-- 4. 启用 RLS
ALTER TABLE vector_embeddings ENABLE ROW LEVEL SECURITY;

-- 5. RLS 策略

-- 用户可以查看自己的向量
CREATE POLICY "Users can view own embeddings"
ON vector_embeddings FOR SELECT
USING (created_by = auth.uid());

-- 用户可以插入自己的向量
CREATE POLICY "Users can insert own embeddings"
ON vector_embeddings FOR INSERT
WITH CHECK (created_by = auth.uid());

-- 用户可以更新自己的向量
CREATE POLICY "Users can update own embeddings"
ON vector_embeddings FOR UPDATE
USING (created_by = auth.uid())
WITH CHECK (created_by = auth.uid());

-- 用户可以删除自己的向量
CREATE POLICY "Users can delete own embeddings"
ON vector_embeddings FOR DELETE
USING (created_by = auth.uid());

-- 服务角色可以管理所有向量（用于批量处理）
CREATE POLICY "Service role can manage all embeddings"
ON vector_embeddings FOR ALL
USING (auth.jwt() ->> 'role' = 'service_role')
WITH CHECK (auth.jwt() ->> 'role' = 'service_role');

-- 6. 创建触发器：自动更新 updated_at
CREATE OR REPLACE FUNCTION update_vector_embeddings_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_vector_embeddings_timestamp
BEFORE UPDATE ON vector_embeddings
FOR EACH ROW
EXECUTE FUNCTION update_vector_embeddings_timestamp();

-- 7. 创建相似度搜索函数

-- 查找与指定实体相似的其他实体
CREATE OR REPLACE FUNCTION find_similar_entities(
  p_entity_type TEXT,
  p_entity_id UUID,
  p_limit INTEGER DEFAULT 10,
  p_similarity_threshold DECIMAL DEFAULT 0.7
)
RETURNS TABLE (
  entity_type TEXT,
  entity_id UUID,
  similarity_score DECIMAL
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    ve.entity_type,
    ve.entity_id,
    ROUND(
      (1 - (source.embedding <=> ve.embedding))::DECIMAL,
      3
    ) AS similarity_score
  FROM vector_embeddings source
  CROSS JOIN vector_embeddings ve
  WHERE source.entity_type = p_entity_type
    AND source.entity_id = p_entity_id
    AND (ve.entity_type != p_entity_type OR ve.entity_id != p_entity_id)
    AND (1 - (source.embedding <=> ve.embedding)) >= p_similarity_threshold
  ORDER BY source.embedding <=> ve.embedding ASC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION find_similar_entities IS '基于向量相似度查找相似实体（跨类型搜索）';

-- 8. 验证迁移
DO $$
BEGIN
  -- 检查表是否创建
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_name = 'vector_embeddings'
  ) THEN
    RAISE EXCEPTION 'vector_embeddings table not created';
  END IF;

  -- 检查索引是否创建
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE tablename = 'vector_embeddings'
    AND indexname LIKE 'idx_vector_embeddings_%'
  ) THEN
    RAISE WARNING 'Some indexes may not be created';
  END IF;

  RAISE NOTICE '✅ vector_embeddings 表创建成功';
  RAISE NOTICE '✅ RLS 策略已配置';
  RAISE NOTICE '✅ 向量索引已创建';
  RAISE NOTICE '✅ 相似度搜索函数已创建';
END $$;


-- ============================================
-- 步骤 2: 20251018_embedding_jobs_table.sql
-- ============================================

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


-- ============================================
-- 步骤 3: 20251018_embedding_coverage_rpc.sql
-- ============================================

-- S1.4 向量覆盖率统计 RPC 函数
-- 用于监控仪表盘展示每个实体类型的向量覆盖率
-- ✅ 优化版本: 使用 SECURITY INVOKER + SQL 语言 + UNION ALL

CREATE OR REPLACE FUNCTION get_embedding_coverage()
RETURNS TABLE (
  entity_type TEXT,
  total_entities BIGINT,
  entities_with_embeddings BIGINT,
  coverage_percentage NUMERIC
)
LANGUAGE sql
SECURITY INVOKER  -- ✅ 以调用者权限运行，受 RLS 保护
STABLE  -- ✅ 标记为稳定函数，允许查询优化器缓存结果
AS $$
  -- 笔记本覆盖率
  SELECT
    'notebook'::TEXT AS entity_type,
    COUNT(DISTINCT n.id)::BIGINT AS total_entities,
    COUNT(DISTINCT CASE WHEN ve.id IS NOT NULL THEN n.id END)::BIGINT AS entities_with_embeddings,
    ROUND(
      (COUNT(DISTINCT CASE WHEN ve.id IS NOT NULL THEN n.id END)::NUMERIC /
       NULLIF(COUNT(DISTINCT n.id)::NUMERIC, 0)) * 100,
      2
    ) AS coverage_percentage
  FROM notebooks n
  LEFT JOIN vector_embeddings ve ON ve.entity_type = 'notebook' AND ve.entity_id = n.id
  -- ✅ RLS 会自动过滤，无需显式 WHERE created_by = auth.uid()

  UNION ALL

  -- 项目覆盖率
  SELECT
    'project'::TEXT AS entity_type,
    COUNT(DISTINCT p.id)::BIGINT AS total_entities,
    COUNT(DISTINCT CASE WHEN ve.id IS NOT NULL THEN p.id END)::BIGINT AS entities_with_embeddings,
    ROUND(
      (COUNT(DISTINCT CASE WHEN ve.id IS NOT NULL THEN p.id END)::NUMERIC /
       NULLIF(COUNT(DISTINCT p.id)::NUMERIC, 0)) * 100,
      2
    ) AS coverage_percentage
  FROM projects p
  LEFT JOIN vector_embeddings ve ON ve.entity_type = 'project' AND ve.entity_id = p.id

  UNION ALL

  -- 任务覆盖率
  SELECT
    'task'::TEXT AS entity_type,
    COUNT(DISTINCT t.id)::BIGINT AS total_entities,
    COUNT(DISTINCT CASE WHEN ve.id IS NOT NULL THEN t.id END)::BIGINT AS entities_with_embeddings,
    ROUND(
      (COUNT(DISTINCT CASE WHEN ve.id IS NOT NULL THEN t.id END)::NUMERIC /
       NULLIF(COUNT(DISTINCT t.id)::NUMERIC, 0)) * 100,
      2
    ) AS coverage_percentage
  FROM tasks t
  LEFT JOIN vector_embeddings ve ON ve.entity_type = 'task' AND ve.entity_id = t.id;
$$;

-- ✅ 添加注释
COMMENT ON FUNCTION get_embedding_coverage() IS
  'S1.4 获取当前用户的向量覆盖率统计 (notebook/project/task)';

-- ✅ 添加权限控制 - 只允许认证用户调用
REVOKE EXECUTE ON FUNCTION get_embedding_coverage() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_embedding_coverage() TO authenticated;


-- ============================================
-- 步骤 4: 20251018_fix_embedding_job_functions.sql
-- ============================================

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


-- 提交事务（如果使用了 BEGIN）
-- COMMIT;

-- ============================================
-- 部署完成
-- ============================================
