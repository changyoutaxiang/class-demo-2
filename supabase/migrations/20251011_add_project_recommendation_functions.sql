-- ============================================
-- 项目推荐数据库函数
-- 创建日期: 2025-10-11
-- 描述: 支持基于向量相似度的项目推荐功能
-- ============================================

-- 1. 为 projects 表添加 embedding 列（如果不存在）
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'projects' AND column_name = 'description_embedding_v4'
  ) THEN
    ALTER TABLE projects ADD COLUMN description_embedding_v4 vector(1024);
    COMMENT ON COLUMN projects.description_embedding_v4 IS '项目描述的向量嵌入（1024维，DashScope v4）';
  END IF;
END $$;

-- 2. 添加 embedding 元数据字段
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'projects' AND column_name = 'embedding_generated_at'
  ) THEN
    ALTER TABLE projects ADD COLUMN embedding_generated_at TIMESTAMP WITH TIME ZONE;
    COMMENT ON COLUMN projects.embedding_generated_at IS 'Embedding 生成时间戳';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'projects' AND column_name = 'embedding_hash'
  ) THEN
    ALTER TABLE projects ADD COLUMN embedding_hash VARCHAR(64);
    COMMENT ON COLUMN projects.embedding_hash IS '内容哈希，用于检测内容变化';
  END IF;
END $$;

-- 3. 创建项目相似度搜索函数（v4 版本，1024维）
CREATE OR REPLACE FUNCTION search_similar_projects_v4(
  query_embedding vector(1024),
  user_id UUID,
  match_threshold DECIMAL DEFAULT 0.65,
  match_count INTEGER DEFAULT 5,
  include_archived BOOLEAN DEFAULT FALSE
)
RETURNS TABLE (
  id UUID,
  name TEXT,
  description TEXT,
  status TEXT,
  progress INTEGER,
  priority TEXT,
  similarity DECIMAL,
  created_at TIMESTAMP WITH TIME ZONE,
  updated_at TIMESTAMP WITH TIME ZONE,
  task_count BIGINT,
  member_count BIGINT,
  tags TEXT[]
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    p.id,
    p.name,
    p.description,
    p.status,
    p.progress,
    p.priority,
    ROUND(
      (1 - (p.description_embedding_v4 <=> query_embedding))::DECIMAL,
      3
    ) AS similarity,
    p.created_at,
    p.updated_at,
    COUNT(DISTINCT t.id) AS task_count,
    COUNT(DISTINCT pm.user_id) AS member_count,
    ARRAY_AGG(DISTINCT pt.name) FILTER (WHERE pt.name IS NOT NULL) AS tags
  FROM projects p
  LEFT JOIN tasks t ON t.project_id = p.id AND t.status != 'deleted'
  LEFT JOIN project_members pm ON pm.project_id = p.id
  LEFT JOIN project_tags pt ON pt.project_id = p.id
  WHERE
    p.created_by = user_id
    AND p.description_embedding_v4 IS NOT NULL
    AND (include_archived OR p.status != 'archived')
    AND (1 - (p.description_embedding_v4 <=> query_embedding)) >= match_threshold
  GROUP BY p.id, p.name, p.description, p.status, p.progress, p.priority,
           p.created_at, p.updated_at, p.description_embedding_v4
  ORDER BY p.description_embedding_v4 <=> query_embedding ASC
  LIMIT match_count;
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION search_similar_projects_v4 IS '基于 1024D 向量的项目相似度搜索';

-- 4. 创建项目 embedding 统计视图
CREATE OR REPLACE VIEW project_embedding_stats AS
SELECT
  COUNT(*) AS total_projects,
  COUNT(description_embedding_v4) AS projects_with_embedding,
  ROUND(
    (COUNT(description_embedding_v4)::DECIMAL / NULLIF(COUNT(*), 0)) * 100,
    2
  ) AS embedding_coverage_percent,
  COUNT(*) FILTER (
    WHERE embedding_generated_at > NOW() - INTERVAL '7 days'
  ) AS recently_generated,
  COUNT(*) FILTER (
    WHERE description_embedding_v4 IS NULL
    AND status != 'archived'
    AND description IS NOT NULL
    AND LENGTH(description) > 10
  ) AS needs_embedding
FROM projects
WHERE status != 'deleted';

COMMENT ON VIEW project_embedding_stats IS '项目 embedding 覆盖率统计';

-- 5. 创建 embedding 更新触发器（自动标记需要更新）
CREATE OR REPLACE FUNCTION mark_project_embedding_outdated()
RETURNS TRIGGER AS $$
BEGIN
  -- 如果名称或描述发生变化，清除 embedding
  IF (OLD.name != NEW.name OR OLD.description != NEW.description) THEN
    NEW.description_embedding_v4 = NULL;
    NEW.embedding_generated_at = NULL;
    NEW.embedding_hash = NULL;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 创建触发器（如果不存在）
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trigger_mark_project_embedding_outdated'
  ) THEN
    CREATE TRIGGER trigger_mark_project_embedding_outdated
    BEFORE UPDATE ON projects
    FOR EACH ROW
    WHEN (OLD.name IS DISTINCT FROM NEW.name OR OLD.description IS DISTINCT FROM NEW.description)
    EXECUTE FUNCTION mark_project_embedding_outdated();
  END IF;
END $$;

-- 6. 添加索引以优化查询性能
CREATE INDEX IF NOT EXISTS idx_projects_embedding_v4_hnsw
ON projects
USING hnsw (description_embedding_v4 vector_cosine_ops)
WITH (m = 16, ef_construction = 64);

CREATE INDEX IF NOT EXISTS idx_projects_created_by
ON projects (created_by)
WHERE status != 'deleted';

CREATE INDEX IF NOT EXISTS idx_projects_status
ON projects (status);

-- 7. 验证安装
DO $$
DECLARE
  embedding_column_exists BOOLEAN;
  function_exists BOOLEAN;
BEGIN
  -- 检查列
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'projects' AND column_name = 'description_embedding_v4'
  ) INTO embedding_column_exists;

  -- 检查函数
  SELECT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE proname = 'search_similar_projects_v4'
  ) INTO function_exists;

  IF NOT embedding_column_exists THEN
    RAISE EXCEPTION '❌ description_embedding_v4 column not created';
  END IF;

  IF NOT function_exists THEN
    RAISE EXCEPTION '❌ search_similar_projects_v4 function not created';
  END IF;

  RAISE NOTICE '✅ 项目推荐数据库函数安装成功！';
  RAISE NOTICE '✓ Column: description_embedding_v4 (vector(1024))';
  RAISE NOTICE '✓ Function: search_similar_projects_v4()';
  RAISE NOTICE '✓ View: project_embedding_stats';
  RAISE NOTICE '✓ Trigger: mark_project_embedding_outdated';
  RAISE NOTICE '✓ Index: idx_projects_embedding_v4_hnsw';
  RAISE NOTICE '';
  RAISE NOTICE '📊 查看统计: SELECT * FROM project_embedding_stats;';
END $$;
