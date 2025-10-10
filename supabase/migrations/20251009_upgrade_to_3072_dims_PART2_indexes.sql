-- ============================================
-- 升级到 3072 维向量 - 第二部分：索引
-- 重要：此文件需要单独执行，不要和其他SQL一起运行
-- ============================================

-- 创建 HNSW 索引（只支持 3072 维，IVFFlat 最多 2000 维）
CREATE INDEX IF NOT EXISTS idx_notebooks_embedding_v2_hnsw 
ON notebooks 
USING hnsw (content_embedding_v2 vector_cosine_ops) 
WITH (m = 24, ef_construction = 128);

-- 创建迁移查询索引
CREATE INDEX IF NOT EXISTS idx_notebooks_needs_v2_migration
ON notebooks(id, updated_at)
WHERE content_embedding IS NOT NULL 
  AND content_embedding_v2 IS NULL 
  AND is_archived = FALSE;
