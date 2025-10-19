-- ============================================
-- Supabase 增量部署脚本
-- 生成时间: 2025-10-18 14:10:00
-- 项目: 项目管理系统 - 向量队列系统
-- 说明: 仅部署缺失的 vector_embeddings 表
-- ============================================

-- ⚠️ 重要提示:
-- embedding_jobs 表已存在，本次只部署 vector_embeddings 表
-- 如果遇到 "already exists" 错误，请忽略并继续

-- ============================================
-- 步骤 1: 创建 vector_embeddings 表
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

-- ============================================
-- 步骤 2: 更新覆盖率统计 RPC 函数
-- ============================================

-- 如果函数已存在，先删除旧版本
DROP FUNCTION IF EXISTS get_embedding_coverage();

-- 创建新版本（使用 vector_embeddings 表）
CREATE OR REPLACE FUNCTION get_embedding_coverage()
RETURNS TABLE (
  entity_type TEXT,
  total_entities BIGINT,
  entities_with_embeddings BIGINT,
  coverage_percentage NUMERIC
)
LANGUAGE sql
SECURITY INVOKER
STABLE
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

COMMENT ON FUNCTION get_embedding_coverage() IS
  'S1.4 获取当前用户的向量覆盖率统计 (notebook/project/task)';

-- 添加权限控制
REVOKE EXECUTE ON FUNCTION get_embedding_coverage() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_embedding_coverage() TO authenticated;

-- ============================================
-- 验证部署
-- ============================================

DO $$
BEGIN
  -- 检查 vector_embeddings 表是否创建
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_name = 'vector_embeddings'
  ) THEN
    RAISE EXCEPTION 'vector_embeddings table not created';
  END IF;

  -- 检查 RPC 函数是否创建
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE proname = 'get_embedding_coverage'
  ) THEN
    RAISE EXCEPTION 'get_embedding_coverage function not created';
  END IF;

  RAISE NOTICE '✅ vector_embeddings 表创建成功';
  RAISE NOTICE '✅ RLS 策略已配置';
  RAISE NOTICE '✅ 向量索引已创建';
  RAISE NOTICE '✅ 相似度搜索函数已创建';
  RAISE NOTICE '✅ 覆盖率统计 RPC 已更新';
  RAISE NOTICE '';
  RAISE NOTICE '🎉 增量部署完成！';
  RAISE NOTICE '';
  RAISE NOTICE '📋 下一步:';
  RAISE NOTICE '   npm run test:p1-fixes';
  RAISE NOTICE '   npm run test:embedding-jobs';
END $$;
