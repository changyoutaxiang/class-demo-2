-- ============================================
-- 添加阿里云 DashScope 1024 维向量支持
-- 创建日期: 2025-10-10
-- 描述: 使用阿里云通义千问 text-embedding-v4 模型（1024维）
-- ============================================

-- 1. 添加新的 1024 维向量列（用于阿里云模型）
ALTER TABLE notebooks 
ADD COLUMN IF NOT EXISTS content_embedding_v4 vector(1024);

-- 添加元数据字段
COMMENT ON COLUMN notebooks.content_embedding_v4 IS '阿里云通义千问 1024 维向量嵌入 (text-embedding-v4)';

-- 2. 更新获取相关笔记的函数，支持 v4 向量
CREATE OR REPLACE FUNCTION get_related_notebooks_v4(
  notebook_id UUID,
  p_limit INTEGER DEFAULT 5,
  similarity_threshold DECIMAL DEFAULT 0.7
)
RETURNS TABLE (
  id UUID,
  title TEXT,
  similarity_score DECIMAL,
  relation_type TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    n.id,
    n.title,
    ROUND(
      (1 - (nb.content_embedding_v4 <=> n.content_embedding_v4))::DECIMAL, 
      3
    ) AS similarity_score,
    'semantic'::TEXT AS relation_type
  FROM notebooks nb
  CROSS JOIN notebooks n
  WHERE nb.id = notebook_id
    AND n.id != notebook_id
    AND nb.content_embedding_v4 IS NOT NULL
    AND n.content_embedding_v4 IS NOT NULL
    AND n.is_archived = FALSE
    AND (1 - (nb.content_embedding_v4 <=> n.content_embedding_v4)) >= similarity_threshold
  ORDER BY nb.content_embedding_v4 <=> n.content_embedding_v4 ASC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION get_related_notebooks_v4 IS '基于阿里云 1024D 向量的相似度检索';

-- 3. 更新维度检测函数
CREATE OR REPLACE FUNCTION get_notebook_embedding_dimension(notebook_id UUID)
RETURNS INTEGER AS $$
DECLARE
  dim INTEGER;
BEGIN
  SELECT 
    CASE 
      WHEN content_embedding_v4 IS NOT NULL THEN 1024
      WHEN content_embedding_v2 IS NOT NULL THEN 3072
      WHEN content_embedding IS NOT NULL THEN 1536
      ELSE 0
    END INTO dim
  FROM notebooks
  WHERE id = notebook_id;
  
  RETURN COALESCE(dim, 0);
END;
$$ LANGUAGE plpgsql STABLE;

-- 4. 更新统计视图
-- 先删除后重建，避免列顺序冲突
DROP VIEW IF EXISTS notebook_embedding_stats_v2;

CREATE VIEW notebook_embedding_stats_v2 AS
SELECT 
  COUNT(*) AS total_notebooks,
  COUNT(content_embedding) AS notebooks_with_1536d,
  COUNT(content_embedding_v2) AS notebooks_with_3072d,
  COUNT(content_embedding_v4) AS notebooks_with_1024d,
  ROUND(
    (COUNT(content_embedding_v4)::DECIMAL / NULLIF(COUNT(*), 0)) * 100, 
    2
  ) AS v4_coverage_percent,
  COUNT(*) FILTER (WHERE embedding_generated_at > NOW() - INTERVAL '7 days') AS recently_generated,
  COUNT(*) FILTER (
    WHERE content_embedding IS NULL 
    AND content_embedding_v2 IS NULL
    AND content_embedding_v4 IS NULL
    AND is_archived = FALSE
  ) AS needs_embedding
FROM notebooks
WHERE is_archived = FALSE;

-- 5. 更新迁移日志以支持不同维度
ALTER TABLE embedding_migration_log
ALTER COLUMN new_dimension DROP DEFAULT;

COMMENT ON COLUMN embedding_migration_log.new_dimension IS '目标维度（1024, 1536, 或 3072）';

-- 6. 验证
DO $$
DECLARE
  v4_column_exists BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'notebooks' AND column_name = 'content_embedding_v4'
  ) INTO v4_column_exists;
  
  IF NOT v4_column_exists THEN
    RAISE EXCEPTION '❌ content_embedding_v4 column not created';
  END IF;
  
  RAISE NOTICE '✅ 阿里云 1024D 向量支持添加成功！';
  RAISE NOTICE '✓ New column: content_embedding_v4 (vector(1024))';
  RAISE NOTICE '✓ Function: get_related_notebooks_v4()';
  RAISE NOTICE '✓ Updated: get_notebook_embedding_dimension()';
  RAISE NOTICE '✓ Updated: notebook_embedding_stats_v2 view';
  RAISE NOTICE '';
  RAISE NOTICE '📊 下一步:';
  RAISE NOTICE '1. 运行批量迁移: npx tsx scripts/batch-migrate-embeddings.ts';
  RAISE NOTICE '2. 验证结果: SELECT * FROM notebook_embedding_stats_v2;';
END $$;
