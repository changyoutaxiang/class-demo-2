-- =====================================================
-- 更新向量维度: 1536 → 1024
-- =====================================================
-- 创建日期: 2025-10-19
-- 目的: 切换到阿里云 DashScope text-embedding-v4 (1024维)
-- 原因: DashScope 性能更好且成本更低
-- =====================================================

-- ===== 步骤1: 删除现有表 (如果有数据需要先备份) =====

-- 检查是否有现有数据
DO $$
DECLARE
  row_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO row_count FROM vector_embeddings;

  IF row_count > 0 THEN
    RAISE NOTICE '⚠️  检测到 % 条现有向量数据', row_count;
    RAISE NOTICE '   这些数据将被删除并重新生成 (1024维)';
  ELSE
    RAISE NOTICE '✅ 没有现有数据,可以安全修改';
  END IF;
END $$;

-- 删除旧表
DROP TABLE IF EXISTS vector_embeddings CASCADE;

-- ===== 步骤2: 创建新表 (1024维) =====

CREATE TABLE vector_embeddings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- 实体标识
  entity_type TEXT NOT NULL CHECK (entity_type IN ('notebook', 'project', 'task')),
  entity_id UUID NOT NULL,

  -- 向量数据 (1024维 - DashScope text-embedding-v4)
  embedding vector(1024) NOT NULL,
  model TEXT NOT NULL DEFAULT 'text-embedding-v4',

  -- 内容哈希 (用于幂等性)
  content_hash TEXT NOT NULL,

  -- 元数据
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- 唯一约束: 每个实体只有一个向量
  CONSTRAINT unique_entity_vector UNIQUE (entity_type, entity_id)
);

-- ===== 步骤3: 创建索引 =====

-- 索引1: 实体查询索引
CREATE INDEX idx_vector_embeddings_entity
  ON vector_embeddings(entity_type, entity_id);

-- 索引2: HNSW 向量相似度索引
-- 参数优化: m=16 (连接数), ef_construction=64 (构建质量)
CREATE INDEX idx_vector_embeddings_hnsw
  ON vector_embeddings
  USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

-- 索引3: 内容哈希索引 (用于幂等性检查)
CREATE INDEX idx_vector_embeddings_content_hash
  ON vector_embeddings(content_hash);

-- 索引4: 创建者索引 (用于 RLS)
CREATE INDEX idx_vector_embeddings_created_by
  ON vector_embeddings(created_by);

-- ===== 步骤4: 启用 RLS =====

ALTER TABLE vector_embeddings ENABLE ROW LEVEL SECURITY;

-- RLS 策略1: 用户只能查看自己的向量
CREATE POLICY "用户只能查看自己的向量"
  ON vector_embeddings
  FOR SELECT
  USING (auth.uid() = created_by);

-- RLS 策略2: 用户只能插入自己的向量
CREATE POLICY "用户只能插入自己的向量"
  ON vector_embeddings
  FOR INSERT
  WITH CHECK (auth.uid() = created_by);

-- RLS 策略3: 用户只能更新自己的向量
CREATE POLICY "用户只能更新自己的向量"
  ON vector_embeddings
  FOR UPDATE
  USING (auth.uid() = created_by);

-- RLS 策略4: 用户只能删除自己的向量
CREATE POLICY "用户只能删除自己的向量"
  ON vector_embeddings
  FOR DELETE
  USING (auth.uid() = created_by);

-- ===== 步骤5: 添加注释 =====

COMMENT ON TABLE vector_embeddings IS '向量嵌入存储表 (1024维 - DashScope text-embedding-v4)';
COMMENT ON COLUMN vector_embeddings.embedding IS '向量数据 (1024维)';
COMMENT ON COLUMN vector_embeddings.model IS '使用的模型 (text-embedding-v4)';
COMMENT ON COLUMN vector_embeddings.content_hash IS 'SHA-256内容哈希,用于幂等性';

-- ===== 验证 =====

DO $$
BEGIN
  RAISE NOTICE '✅ vector_embeddings 表已更新为 1024 维';
  RAISE NOTICE '📝 模型: DashScope text-embedding-v4';
  RAISE NOTICE '🔧 索引: entity, hnsw, content_hash, created_by';
  RAISE NOTICE '🛡️  RLS: 已启用,用户级数据隔离';
  RAISE NOTICE '';
  RAISE NOTICE '下一步: 运行批量回填脚本重新生成所有向量';
  RAISE NOTICE '   npm run backfill-embeddings';
END $$;
