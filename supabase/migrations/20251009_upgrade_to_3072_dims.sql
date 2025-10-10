-- ============================================
-- 升级到 3072 维向量（高性能方案 A）
-- 创建日期: 2025-10-09
-- 描述: 添加 3072 维向量字段，支持更高质量的语义搜索
-- ============================================

-- 1. 添加新的 3072 维向量列
-- 使用 v2 后缀以支持平滑迁移
ALTER TABLE notebooks 
ADD COLUMN IF NOT EXISTS content_embedding_v2 vector(3072);

-- 添加元数据字段
COMMENT ON COLUMN notebooks.content_embedding_v2 IS '高性能 3072 维向量嵌入 (text-embedding-3-large)';

-- 2. 创建 3072 维向量的索引
-- 只使用 HNSW 索引（IVFFlat 最多支持 2000 维）
-- 注意：移除 CONCURRENTLY 以允许在事务块中执行
DO $$
BEGIN
  -- 检查索引是否已存在
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE tablename = 'notebooks' 
    AND indexname = 'idx_notebooks_embedding_v2_hnsw'
  ) THEN
    -- 创建 HNSW 索引（优化参数以提升性能）
    BEGIN
      CREATE INDEX idx_notebooks_embedding_v2_hnsw 
      ON notebooks 
      USING hnsw (content_embedding_v2 vector_cosine_ops) 
      WITH (m = 24, ef_construction = 128);
      
      RAISE NOTICE 'HNSW index for 3072D vectors created successfully';
    EXCEPTION WHEN OTHERS THEN
      -- HNSW 不可用，记录警告但不创建索引
      -- IVFFlat 无法支持 3072 维向量（最大 2000 维）
      RAISE WARNING 'Failed to create HNSW index: %. Vector search may be slower without index.', SQLERRM;
    END;
  ELSE
    RAISE NOTICE 'HNSW index already exists, skipping';
  END IF;
END $$;

-- 3. 创建增强的相似度检索函数（使用 3072 维向量）
CREATE OR REPLACE FUNCTION get_related_notebooks_v2(
  notebook_id UUID,
  p_limit INTEGER DEFAULT 5,
  similarity_threshold DECIMAL DEFAULT 0.7,
  use_v2_embedding BOOLEAN DEFAULT TRUE
)
RETURNS TABLE (
  id UUID,
  title TEXT,
  similarity_score DECIMAL,
  relation_type TEXT
) AS $$
BEGIN
  -- 根据参数选择使用哪个向量列
  IF use_v2_embedding THEN
    RETURN QUERY
    SELECT 
      n.id,
      n.title,
      ROUND(
        (1 - (nb.content_embedding_v2 <=> n.content_embedding_v2))::DECIMAL, 
        3
      ) AS similarity_score,
      'semantic'::TEXT AS relation_type
    FROM notebooks nb
    CROSS JOIN notebooks n
    WHERE nb.id = notebook_id
      AND n.id != notebook_id
      AND nb.content_embedding_v2 IS NOT NULL
      AND n.content_embedding_v2 IS NOT NULL
      AND n.is_archived = FALSE
      AND (1 - (nb.content_embedding_v2 <=> n.content_embedding_v2)) >= similarity_threshold
    ORDER BY nb.content_embedding_v2 <=> n.content_embedding_v2 ASC
    LIMIT p_limit;
  ELSE
    -- 降级使用原始 1536 维向量
    RETURN QUERY
    SELECT 
      n.id,
      n.title,
      ROUND(
        (1 - (nb.content_embedding <=> n.content_embedding))::DECIMAL, 
        3
      ) AS similarity_score,
      'semantic'::TEXT AS relation_type
    FROM notebooks nb
    CROSS JOIN notebooks n
    WHERE nb.id = notebook_id
      AND n.id != notebook_id
      AND nb.content_embedding IS NOT NULL
      AND n.content_embedding IS NOT NULL
      AND n.is_archived = FALSE
      AND (1 - (nb.content_embedding <=> n.content_embedding)) >= similarity_threshold
    ORDER BY nb.content_embedding <=> n.content_embedding ASC
    LIMIT p_limit;
  END IF;
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION get_related_notebooks_v2 IS '增强的相似度检索，支持 3072 维和 1536 维向量';

-- 4. 创建向量维度检测函数
CREATE OR REPLACE FUNCTION get_notebook_embedding_dimension(notebook_id UUID)
RETURNS INTEGER AS $$
DECLARE
  dim INTEGER;
BEGIN
  SELECT 
    CASE 
      WHEN content_embedding_v2 IS NOT NULL THEN 3072
      WHEN content_embedding IS NOT NULL THEN 1536
      ELSE 0
    END INTO dim
  FROM notebooks
  WHERE id = notebook_id;
  
  RETURN COALESCE(dim, 0);
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION get_notebook_embedding_dimension IS '获取笔记的向量维度（3072, 1536, 或 0 表示未生成）';

-- 5. 创建统计视图（增强版）
CREATE OR REPLACE VIEW notebook_embedding_stats_v2 AS
SELECT 
  COUNT(*) AS total_notebooks,
  COUNT(content_embedding) AS notebooks_with_1536d,
  COUNT(content_embedding_v2) AS notebooks_with_3072d,
  ROUND(
    (COUNT(content_embedding_v2)::DECIMAL / NULLIF(COUNT(*), 0)) * 100, 
    2
  ) AS v2_coverage_percent,
  COUNT(*) FILTER (WHERE embedding_generated_at > NOW() - INTERVAL '7 days') AS recently_generated,
  COUNT(*) FILTER (
    WHERE content_embedding IS NULL 
    AND content_embedding_v2 IS NULL 
    AND is_archived = FALSE
  ) AS needs_embedding
FROM notebooks
WHERE is_archived = FALSE;

COMMENT ON VIEW notebook_embedding_stats_v2 IS '嵌入生成统计（包含 1536D 和 3072D）';

-- 6. 创建迁移状态追踪表
CREATE TABLE IF NOT EXISTS embedding_migration_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notebook_id UUID NOT NULL REFERENCES notebooks(id) ON DELETE CASCADE,
  old_dimension INTEGER DEFAULT 1536,
  new_dimension INTEGER DEFAULT 3072,
  migrated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  migration_time_ms INTEGER,
  token_usage INTEGER,
  success BOOLEAN DEFAULT TRUE,
  error_message TEXT,
  
  UNIQUE(notebook_id)
);

CREATE INDEX IF NOT EXISTS idx_migration_log_success 
ON embedding_migration_log(success, migrated_at DESC);

COMMENT ON TABLE embedding_migration_log IS '向量迁移日志，用于追踪 1536D -> 3072D 的迁移进度';

-- 7. 创建迁移辅助函数
CREATE OR REPLACE FUNCTION should_migrate_to_v2(
  p_notebook_id UUID,
  force_migrate BOOLEAN DEFAULT FALSE
)
RETURNS BOOLEAN AS $$
DECLARE
  has_v2 BOOLEAN;
  already_migrated BOOLEAN;
BEGIN
  -- 检查是否已有 v2 向量
  SELECT content_embedding_v2 IS NOT NULL INTO has_v2
  FROM notebooks
  WHERE id = p_notebook_id;
  
  -- 如果强制迁移，忽略其他条件
  IF force_migrate THEN
    RETURN TRUE;
  END IF;
  
  -- 已有 v2 向量，无需迁移
  IF has_v2 THEN
    RETURN FALSE;
  END IF;
  
  -- 检查是否已尝试迁移过
  SELECT EXISTS(
    SELECT 1 FROM embedding_migration_log
    WHERE notebook_id = p_notebook_id
    AND success = FALSE
  ) INTO already_migrated;
  
  -- 如果之前迁移失败过，需要等待一段时间再重试
  IF already_migrated THEN
    RETURN FALSE;
  END IF;
  
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION should_migrate_to_v2 IS '判断笔记是否需要迁移到 3072D 向量';

-- 8. 创建批量迁移进度查询函数
CREATE OR REPLACE FUNCTION get_migration_progress()
RETURNS TABLE (
  total_notebooks BIGINT,
  migrated_count BIGINT,
  success_count BIGINT,
  failed_count BIGINT,
  progress_percent DECIMAL,
  estimated_time_hours DECIMAL
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COUNT(*)::BIGINT AS total_notebooks,
    COUNT(content_embedding_v2)::BIGINT AS migrated_count,
    COALESCE(
      (SELECT COUNT(*)::BIGINT FROM embedding_migration_log WHERE success = TRUE),
      0
    ) AS success_count,
    COALESCE(
      (SELECT COUNT(*)::BIGINT FROM embedding_migration_log WHERE success = FALSE),
      0
    ) AS failed_count,
    ROUND(
      (COUNT(content_embedding_v2)::DECIMAL / NULLIF(COUNT(*), 0)) * 100,
      2
    ) AS progress_percent,
    ROUND(
      (COUNT(*) - COUNT(content_embedding_v2))::DECIMAL / 100, -- 假设每小时处理 100 个
      2
    ) AS estimated_time_hours
  FROM notebooks
  WHERE is_archived = FALSE;
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION get_migration_progress IS '获取向量迁移进度统计';

-- 9. 性能优化：添加部分索引（仅索引需要迁移的笔记）
-- 注意：移除 CONCURRENTLY 以允许在事务块中执行
CREATE INDEX IF NOT EXISTS idx_notebooks_needs_v2_migration
ON notebooks(id, updated_at)
WHERE content_embedding IS NOT NULL 
  AND content_embedding_v2 IS NULL 
  AND is_archived = FALSE;

COMMENT ON INDEX idx_notebooks_needs_v2_migration IS '加速查找需要迁移的笔记';

-- 10. 创建清理函数（可选）
CREATE OR REPLACE FUNCTION cleanup_old_embeddings(
  keep_days INTEGER DEFAULT 30
)
RETURNS INTEGER AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  -- 删除旧的 1536D 向量（如果已有 3072D 向量且超过指定天数）
  UPDATE notebooks
  SET content_embedding = NULL
  WHERE content_embedding_v2 IS NOT NULL
    AND embedding_generated_at < NOW() - (keep_days || ' days')::INTERVAL;
  
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  
  RAISE NOTICE 'Cleaned up % old 1536D embeddings', deleted_count;
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION cleanup_old_embeddings IS '清理旧的 1536D 向量（节省存储空间）';

-- 11. 验证和总结
DO $$
DECLARE
  v2_column_exists BOOLEAN;
  v2_index_exists BOOLEAN;
BEGIN
  -- 检查 v2 列
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'notebooks' AND column_name = 'content_embedding_v2'
  ) INTO v2_column_exists;
  
  -- 检查 v2 索引
  SELECT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE tablename = 'notebooks' 
    AND (indexname = 'idx_notebooks_embedding_v2_hnsw' OR indexname = 'idx_notebooks_embedding_v2_ivf')
  ) INTO v2_index_exists;
  
  IF NOT v2_column_exists THEN
    RAISE EXCEPTION '❌ content_embedding_v2 column not created';
  END IF;
  
  IF NOT v2_index_exists THEN
    RAISE EXCEPTION '❌ Vector index for v2 not created';
  END IF;
  
  RAISE NOTICE '✅ 3072D vector upgrade completed successfully!';
  RAISE NOTICE '✓ New column: content_embedding_v2 (vector(3072))';
  RAISE NOTICE '✓ Optimized index created';
  RAISE NOTICE '✓ Enhanced search functions ready';
  RAISE NOTICE '✓ Migration tracking enabled';
  RAISE NOTICE '';
  RAISE NOTICE '📊 Next steps:';
  RAISE NOTICE '1. Set USE_HIGH_PERFORMANCE_EMBEDDINGS=true in .env';
  RAISE NOTICE '2. Run batch migration: npm run migrate:embeddings';
  RAISE NOTICE '3. Monitor progress: SELECT * FROM notebook_embedding_stats_v2;';
END $$;
