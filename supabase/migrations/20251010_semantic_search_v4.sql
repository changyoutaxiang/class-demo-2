-- 语义搜索功能 - 使用 1024D 向量 (v4)
-- 创建日期: 2025-10-10
-- 描述: 基于 content_embedding_v4 字段的语义搜索功能

-- 1. 创建语义搜索函数
CREATE OR REPLACE FUNCTION semantic_search_notebooks_v4(
  query_embedding vector(1024),
  match_threshold float DEFAULT 0.6,
  match_count int DEFAULT 10,
  filter_user_id uuid DEFAULT NULL,
  filter_project_id uuid DEFAULT NULL,
  filter_type text DEFAULT NULL,
  exclude_archived boolean DEFAULT true
)
RETURNS TABLE (
  id uuid,
  title text,
  content text,
  type text,
  tags text[],
  project_id uuid,
  created_at timestamptz,
  updated_at timestamptz,
  similarity_score float,
  content_preview text
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    n.id,
    n.title,
    n.content,
    n.type::text,
    n.tags,
    n.project_id,
    n.created_at,
    n.updated_at,
    -- 计算余弦相似度
    1 - (n.content_embedding_v4 <=> query_embedding) as similarity_score,
    -- 生成内容预览（前200字符）
    CASE 
      WHEN LENGTH(n.content) > 200 THEN SUBSTRING(n.content, 1, 200) || '...'
      ELSE n.content
    END as content_preview
  FROM notebooks n
  WHERE 
    -- 必须有 embedding
    n.content_embedding_v4 IS NOT NULL
    -- 相似度阈值
    AND 1 - (n.content_embedding_v4 <=> query_embedding) >= match_threshold
    -- 用户过滤（如果提供）
    AND (filter_user_id IS NULL OR n.user_id = filter_user_id)
    -- 项目过滤（如果提供）
    AND (filter_project_id IS NULL OR n.project_id = filter_project_id)
    -- 类型过滤（如果提供）
    AND (filter_type IS NULL OR n.type::text = filter_type)
    -- 排除已归档（如果指定）
    AND (NOT exclude_archived OR n.is_archived = false OR n.is_archived IS NULL)
  ORDER BY 
    similarity_score DESC
  LIMIT match_count;
END;
$$;

-- 2. 创建混合搜索函数（结合关键词和语义）
CREATE OR REPLACE FUNCTION hybrid_search_notebooks_v4(
  search_query text,
  query_embedding vector(1024),
  match_threshold float DEFAULT 0.5,
  match_count int DEFAULT 10,
  filter_user_id uuid DEFAULT NULL,
  filter_project_id uuid DEFAULT NULL,
  filter_type text DEFAULT NULL,
  exclude_archived boolean DEFAULT true
)
RETURNS TABLE (
  id uuid,
  title text,
  content text,
  type text,
  tags text[],
  project_id uuid,
  created_at timestamptz,
  updated_at timestamptz,
  similarity_score float,
  keyword_score float,
  combined_score float,
  content_preview text,
  match_type text
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  WITH semantic_results AS (
    -- 语义搜索结果
    SELECT 
      n.id,
      n.title,
      n.content,
      n.type::text,
      n.tags,
      n.project_id,
      n.created_at,
      n.updated_at,
      1 - (n.content_embedding_v4 <=> query_embedding) as sim_score,
      0.0 as kw_score,
      CASE 
        WHEN LENGTH(n.content) > 200 THEN SUBSTRING(n.content, 1, 200) || '...'
        ELSE n.content
      END as preview
    FROM notebooks n
    WHERE 
      n.content_embedding_v4 IS NOT NULL
      AND 1 - (n.content_embedding_v4 <=> query_embedding) >= match_threshold
      AND (filter_user_id IS NULL OR n.user_id = filter_user_id)
      AND (filter_project_id IS NULL OR n.project_id = filter_project_id)
      AND (filter_type IS NULL OR n.type::text = filter_type)
      AND (NOT exclude_archived OR n.is_archived = false OR n.is_archived IS NULL)
  ),
  keyword_results AS (
    -- 关键词搜索结果
    SELECT 
      n.id,
      n.title,
      n.content,
      n.type::text,
      n.tags,
      n.project_id,
      n.created_at,
      n.updated_at,
      0.0 as sim_score,
      -- 简单的文本匹配评分（标题权重更高）
      (
        CASE WHEN n.title ILIKE '%' || search_query || '%' THEN 1.0 ELSE 0.0 END +
        CASE WHEN n.content ILIKE '%' || search_query || '%' THEN 0.5 ELSE 0.0 END +
        CASE WHEN search_query = ANY(n.tags) THEN 0.8 ELSE 0.0 END
      ) as kw_score,
      CASE 
        WHEN LENGTH(n.content) > 200 THEN SUBSTRING(n.content, 1, 200) || '...'
        ELSE n.content
      END as preview
    FROM notebooks n
    WHERE 
      (
        n.title ILIKE '%' || search_query || '%'
        OR n.content ILIKE '%' || search_query || '%'
        OR search_query = ANY(n.tags)
      )
      AND (filter_user_id IS NULL OR n.user_id = filter_user_id)
      AND (filter_project_id IS NULL OR n.project_id = filter_project_id)
      AND (filter_type IS NULL OR n.type::text = filter_type)
      AND (NOT exclude_archived OR n.is_archived = false OR n.is_archived IS NULL)
  ),
  combined_results AS (
    -- 合并两种搜索结果
    SELECT 
      COALESCE(s.id, k.id) as id,
      COALESCE(s.title, k.title) as title,
      COALESCE(s.content, k.content) as content,
      COALESCE(s.type, k.type) as type,
      COALESCE(s.tags, k.tags) as tags,
      COALESCE(s.project_id, k.project_id) as project_id,
      COALESCE(s.created_at, k.created_at) as created_at,
      COALESCE(s.updated_at, k.updated_at) as updated_at,
      COALESCE(s.sim_score, 0.0) as sim_score,
      COALESCE(k.kw_score, 0.0) as kw_score,
      COALESCE(s.preview, k.preview) as preview,
      CASE 
        WHEN s.id IS NOT NULL AND k.id IS NOT NULL THEN 'both'
        WHEN s.id IS NOT NULL THEN 'semantic'
        ELSE 'keyword'
      END as match_type
    FROM semantic_results s
    FULL OUTER JOIN keyword_results k ON s.id = k.id
  )
  SELECT 
    id,
    title,
    content,
    type,
    tags,
    project_id,
    created_at,
    updated_at,
    sim_score as similarity_score,
    kw_score as keyword_score,
    -- 组合评分（语义搜索权重 70%，关键词权重 30%）
    (sim_score * 0.7 + kw_score * 0.3) as combined_score,
    preview as content_preview,
    match_type
  FROM combined_results
  WHERE 
    -- 至少有一种匹配
    sim_score > 0 OR kw_score > 0
  ORDER BY 
    combined_score DESC,
    updated_at DESC
  LIMIT match_count;
END;
$$;

-- 3. 添加注释
COMMENT ON FUNCTION semantic_search_notebooks_v4 IS '
纯语义搜索函数，使用 1024D 向量 (content_embedding_v4)
参数:
  - query_embedding: 查询文本的 embedding 向量
  - match_threshold: 相似度阈值 (0-1)，默认 0.6
  - match_count: 返回结果数量，默认 10
  - filter_user_id: 按用户过滤
  - filter_project_id: 按项目过滤
  - filter_type: 按笔记类型过滤
  - exclude_archived: 排除已归档笔记，默认 true
';

COMMENT ON FUNCTION hybrid_search_notebooks_v4 IS '
混合搜索函数，结合语义搜索和关键词搜索
- 语义搜索：基于向量相似度
- 关键词搜索：基于文本匹配（标题、内容、标签）
- 评分策略：语义 70% + 关键词 30%
';

-- 4. 授权
GRANT EXECUTE ON FUNCTION semantic_search_notebooks_v4 TO authenticated;
GRANT EXECUTE ON FUNCTION hybrid_search_notebooks_v4 TO authenticated;
