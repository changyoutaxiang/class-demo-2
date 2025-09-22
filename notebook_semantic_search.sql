-- 记事本语义搜索功能实现
-- 使用PostgreSQL全文搜索和pg_trgm扩展实现智能搜索

-- 1. 启用必要的扩展
CREATE EXTENSION IF NOT EXISTS pg_trgm; -- 相似度搜索
CREATE EXTENSION IF NOT EXISTS unaccent; -- 去除重音符号
-- CREATE EXTENSION IF NOT EXISTS vector; -- 向量搜索（如果支持）

-- 2. 添加全文搜索配置
-- 创建中文搜索配置（使用simple配置作为基础）
-- 先检查是否存在，不存在则创建
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_ts_config WHERE cfgname = 'chinese_search'
  ) THEN
    CREATE TEXT SEARCH CONFIGURATION chinese_search (COPY = simple);
  END IF;
END $$;

-- 3. 为notebooks表添加搜索相关字段
ALTER TABLE notebooks ADD COLUMN IF NOT EXISTS search_vector tsvector;
ALTER TABLE notebooks ADD COLUMN IF NOT EXISTS content_preview TEXT GENERATED ALWAYS AS (
  CASE
    WHEN LENGTH(content) > 200 THEN SUBSTRING(content FROM 1 FOR 200) || '...'
    ELSE content
  END
) STORED;

-- 4. 创建更新搜索向量的函数
CREATE OR REPLACE FUNCTION update_notebook_search_vector()
RETURNS TRIGGER AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('simple', COALESCE(NEW.title, '')), 'A') ||
    setweight(to_tsvector('simple', COALESCE(NEW.content, '')), 'B') ||
    setweight(to_tsvector('simple', COALESCE(array_to_string(NEW.tags, ' '), '')), 'C');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 5. 创建触发器自动更新搜索向量
DROP TRIGGER IF EXISTS update_notebook_search_vector_trigger ON notebooks;
CREATE TRIGGER update_notebook_search_vector_trigger
BEFORE INSERT OR UPDATE OF title, content, tags ON notebooks
FOR EACH ROW
EXECUTE FUNCTION update_notebook_search_vector();

-- 6. 更新现有记录的搜索向量
UPDATE notebooks
SET search_vector =
  setweight(to_tsvector('simple', COALESCE(title, '')), 'A') ||
  setweight(to_tsvector('simple', COALESCE(content, '')), 'B') ||
  setweight(to_tsvector('simple', COALESCE(array_to_string(tags, ' '), '')), 'C');

-- 7. 创建搜索索引
CREATE INDEX IF NOT EXISTS idx_notebooks_search_vector ON notebooks USING GIN (search_vector);
CREATE INDEX IF NOT EXISTS idx_notebooks_title_trgm ON notebooks USING GIN (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_notebooks_content_trgm ON notebooks USING GIN (content gin_trgm_ops);

-- 8. 创建智能搜索函数
CREATE OR REPLACE FUNCTION search_notebooks(
  search_query TEXT,
  p_project_id UUID DEFAULT NULL,
  p_task_id UUID DEFAULT NULL,
  p_tags TEXT[] DEFAULT NULL,
  p_limit INTEGER DEFAULT 20,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  title TEXT,
  content_preview TEXT,
  content_type TEXT,
  type TEXT,
  tags TEXT[],
  project_id UUID,
  task_id UUID,
  is_archived BOOLEAN,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  version INTEGER,
  relevance_score FLOAT,
  match_type TEXT
) AS $$
DECLARE
  tsquery_value tsquery;
  processed_query TEXT;
BEGIN
  -- 处理搜索查询
  processed_query := regexp_replace(search_query, '[^\w\s\u4e00-\u9fa5]', ' ', 'g');
  processed_query := trim(processed_query);

  -- 如果查询为空，返回空结果
  IF processed_query = '' THEN
    RETURN;
  END IF;

  -- 创建tsquery
  tsquery_value := plainto_tsquery('simple', processed_query);

  RETURN QUERY
  WITH search_results AS (
    SELECT
      n.*,
      -- 计算不同类型的相关性分数
      GREATEST(
        -- 全文搜索分数
        CASE WHEN tsquery_value IS NOT NULL
          THEN ts_rank(n.search_vector, tsquery_value)
          ELSE 0
        END,
        -- 标题相似度
        similarity(n.title, search_query) * 2,
        -- 内容相似度（权重较低）
        similarity(LEFT(n.content, 500), search_query) * 0.5
      ) AS score,
      -- 确定匹配类型
      CASE
        WHEN n.title ILIKE '%' || search_query || '%' THEN 'exact_title'
        WHEN n.content ILIKE '%' || search_query || '%' THEN 'exact_content'
        WHEN tsquery_value IS NOT NULL AND n.search_vector @@ tsquery_value THEN 'fulltext'
        WHEN similarity(n.title, search_query) > 0.3 THEN 'fuzzy_title'
        WHEN similarity(LEFT(n.content, 500), search_query) > 0.3 THEN 'fuzzy_content'
        ELSE 'related'
      END AS match_type_value
    FROM notebooks n
    WHERE
      -- 基本过滤条件
      (p_project_id IS NULL OR n.project_id = p_project_id)
      AND (p_task_id IS NULL OR n.task_id = p_task_id)
      AND (p_tags IS NULL OR n.tags && p_tags)
      AND (
        -- 多种搜索条件（OR关系）
        -- 1. 精确匹配
        n.title ILIKE '%' || search_query || '%'
        OR n.content ILIKE '%' || search_query || '%'
        -- 2. 全文搜索
        OR (tsquery_value IS NOT NULL AND n.search_vector @@ tsquery_value)
        -- 3. 相似度搜索
        OR similarity(n.title, search_query) > 0.3
        OR similarity(LEFT(n.content, 500), search_query) > 0.2
        -- 4. 标签匹配
        OR EXISTS (
          SELECT 1 FROM unnest(n.tags) AS tag
          WHERE tag ILIKE '%' || search_query || '%'
        )
      )
  )
  SELECT
    sr.id,
    sr.title,
    sr.content_preview,
    sr.content_type,
    sr.type,
    sr.tags,
    sr.project_id,
    sr.task_id,
    sr.is_archived,
    sr.created_at,
    sr.updated_at,
    sr.version,
    sr.score AS relevance_score,
    sr.match_type_value AS match_type
  FROM search_results sr
  ORDER BY
    -- 优先显示未归档的
    sr.is_archived ASC,
    -- 按相关性分数排序
    sr.score DESC,
    -- 最近更新的优先
    sr.updated_at DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$ LANGUAGE plpgsql;

-- 9. 创建搜索建议函数（自动完成）
CREATE OR REPLACE FUNCTION get_search_suggestions(
  partial_query TEXT,
  p_limit INTEGER DEFAULT 10
)
RETURNS TABLE (
  suggestion TEXT,
  suggestion_type TEXT,
  usage_count INTEGER
) AS $$
BEGIN
  RETURN QUERY
  WITH suggestions AS (
    -- 从标题获取建议
    SELECT DISTINCT
      title AS suggestion,
      'title' AS type,
      COUNT(*) AS count
    FROM notebooks
    WHERE title ILIKE partial_query || '%'
    GROUP BY title

    UNION ALL

    -- 从标签获取建议
    SELECT DISTINCT
      unnest(tags) AS suggestion,
      'tag' AS type,
      COUNT(*) AS count
    FROM notebooks
    WHERE EXISTS (
      SELECT 1 FROM unnest(tags) AS tag
      WHERE tag ILIKE partial_query || '%'
    )
    GROUP BY unnest(tags)

    UNION ALL

    -- 从常用词获取建议（基于内容）
    SELECT DISTINCT
      word AS suggestion,
      'keyword' AS type,
      COUNT(*) AS count
    FROM (
      SELECT regexp_split_to_table(
        regexp_replace(content, '[^\w\s\u4e00-\u9fa5]', ' ', 'g'),
        '\s+'
      ) AS word
      FROM notebooks
    ) words
    WHERE
      LENGTH(word) > 2
      AND word ILIKE partial_query || '%'
    GROUP BY word
    HAVING COUNT(*) > 2
  )
  SELECT
    s.suggestion,
    s.type AS suggestion_type,
    s.count::INTEGER AS usage_count
  FROM suggestions s
  ORDER BY
    -- 优先显示标题
    CASE s.type
      WHEN 'title' THEN 1
      WHEN 'tag' THEN 2
      ELSE 3
    END,
    -- 使用频率高的优先
    s.count DESC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql;

-- 10. 创建相关记事本推荐函数
CREATE OR REPLACE FUNCTION get_related_notebooks(
  notebook_id UUID,
  p_limit INTEGER DEFAULT 5
)
RETURNS TABLE (
  id UUID,
  title TEXT,
  similarity_score FLOAT,
  relation_type TEXT
) AS $$
DECLARE
  target_tags TEXT[];
  target_project_id UUID;
  target_task_id UUID;
  target_title TEXT;
  target_content TEXT;
BEGIN
  -- 获取目标记事本信息
  SELECT tags, project_id, task_id, title, LEFT(content, 1000)
  INTO target_tags, target_project_id, target_task_id, target_title, target_content
  FROM notebooks
  WHERE notebooks.id = notebook_id;

  RETURN QUERY
  WITH related AS (
    SELECT
      n.id,
      n.title,
      -- 计算相似度分数
      (
        -- 标签相似度（权重40%）
        CASE
          WHEN target_tags IS NOT NULL AND n.tags IS NOT NULL
          THEN COALESCE(
            ARRAY_LENGTH(target_tags, 1) * 1.0 /
            NULLIF(ARRAY_LENGTH(target_tags | n.tags, 1), 0) * 0.4,
            0
          )
          ELSE 0
        END +
        -- 项目相同（权重30%）
        CASE WHEN n.project_id = target_project_id THEN 0.3 ELSE 0 END +
        -- 任务相同（权重20%）
        CASE WHEN n.task_id = target_task_id THEN 0.2 ELSE 0 END +
        -- 标题相似度（权重10%）
        similarity(n.title, target_title) * 0.1
      ) AS score,
      -- 确定关系类型
      CASE
        WHEN n.project_id = target_project_id AND n.task_id = target_task_id THEN 'same_task'
        WHEN n.project_id = target_project_id THEN 'same_project'
        WHEN target_tags IS NOT NULL AND n.tags && target_tags THEN 'similar_tags'
        ELSE 'content_similar'
      END AS relation
    FROM notebooks n
    WHERE
      n.id != notebook_id
      AND NOT n.is_archived
      AND (
        -- 同项目或任务
        n.project_id = target_project_id
        OR n.task_id = target_task_id
        -- 有共同标签
        OR (target_tags IS NOT NULL AND n.tags && target_tags)
        -- 标题相似
        OR similarity(n.title, target_title) > 0.3
      )
  )
  SELECT
    r.id,
    r.title,
    r.score AS similarity_score,
    r.relation AS relation_type
  FROM related r
  ORDER BY r.score DESC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql;

-- 11. 创建搜索历史表（可选）
CREATE TABLE IF NOT EXISTS notebook_search_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  search_query TEXT NOT NULL,
  result_count INTEGER DEFAULT 0,
  user_id UUID, -- 如果有用户系统
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 12. 创建热门搜索统计视图
CREATE OR REPLACE VIEW popular_searches AS
SELECT
  search_query,
  COUNT(*) as search_count,
  AVG(result_count) as avg_results,
  MAX(created_at) as last_searched
FROM notebook_search_history
WHERE created_at > NOW() - INTERVAL '30 days'
GROUP BY search_query
HAVING COUNT(*) > 1
ORDER BY search_count DESC
LIMIT 20;

-- 13. 添加索引优化性能
CREATE INDEX IF NOT EXISTS idx_search_history_created_at ON notebook_search_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_search_history_query ON notebook_search_history(search_query);

-- 14. 创建搜索分析函数
CREATE OR REPLACE FUNCTION analyze_search_effectiveness()
RETURNS TABLE (
  total_searches INTEGER,
  unique_queries INTEGER,
  avg_results_per_search NUMERIC,
  searches_with_no_results INTEGER,
  most_common_queries JSONB
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    COUNT(*)::INTEGER as total_searches,
    COUNT(DISTINCT search_query)::INTEGER as unique_queries,
    ROUND(AVG(result_count), 2) as avg_results_per_search,
    COUNT(*) FILTER (WHERE result_count = 0)::INTEGER as searches_with_no_results,
    JSONB_AGG(
      JSONB_BUILD_OBJECT(
        'query', search_query,
        'count', search_count
      ) ORDER BY search_count DESC
    ) FILTER (WHERE search_count > 1) as most_common_queries
  FROM (
    SELECT
      search_query,
      COUNT(*) as search_count,
      AVG(result_count) as result_count
    FROM notebook_search_history
    WHERE created_at > NOW() - INTERVAL '30 days'
    GROUP BY search_query
  ) grouped_searches
  LIMIT 1;
END;
$$ LANGUAGE plpgsql;

-- 添加注释
COMMENT ON FUNCTION search_notebooks IS '智能搜索记事本，支持全文搜索、模糊匹配和标签过滤';
COMMENT ON FUNCTION get_search_suggestions IS '获取搜索建议，用于自动完成功能';
COMMENT ON FUNCTION get_related_notebooks IS '获取相关记事本推荐';
COMMENT ON TABLE notebook_search_history IS '记事本搜索历史记录';
COMMENT ON VIEW popular_searches IS '热门搜索统计';

-- 测试查询示例
-- SELECT * FROM search_notebooks('会议', NULL, NULL, NULL, 10, 0);
-- SELECT * FROM get_search_suggestions('技术', 5);
-- SELECT * FROM get_related_notebooks('some-notebook-id', 5);