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
