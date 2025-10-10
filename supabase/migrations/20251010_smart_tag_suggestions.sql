-- 智能标签推荐功能
-- 创建日期: 2025-10-10
-- 描述: 基于相似笔记和使用频率的智能标签推荐

-- 1. 获取相似笔记的标签推荐
CREATE OR REPLACE FUNCTION suggest_tags_from_similar_notebooks(
  p_notebook_id uuid,
  p_similarity_threshold float DEFAULT 0.6,
  p_max_similar_notebooks int DEFAULT 10,
  p_max_suggestions int DEFAULT 8
)
RETURNS TABLE (
  tag text,
  frequency bigint,
  avg_similarity float,
  source_count int,
  confidence_score float
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  WITH current_notebook AS (
    -- 获取当前笔记的信息
    SELECT 
      n.content_embedding_v4,
      n.tags,
      n.project_id,
      n.user_id
    FROM notebooks n
    WHERE n.id = p_notebook_id
  ),
  similar_notebooks AS (
    -- 查找相似笔记
    SELECT 
      n.id,
      n.tags,
      1 - (n.content_embedding_v4 <=> cn.content_embedding_v4) as similarity
    FROM notebooks n, current_notebook cn
    WHERE 
      n.id != p_notebook_id
      AND n.content_embedding_v4 IS NOT NULL
      AND cn.content_embedding_v4 IS NOT NULL
      AND 1 - (n.content_embedding_v4 <=> cn.content_embedding_v4) >= p_similarity_threshold
      AND n.user_id = cn.user_id
      AND n.is_archived IS NOT TRUE
    ORDER BY similarity DESC
    LIMIT p_max_similar_notebooks
  ),
  tag_stats AS (
    -- 统计标签出现频率
    SELECT 
      UNNEST(sn.tags) as tag_name,
      COUNT(*) as tag_frequency,
      AVG(sn.similarity) as avg_sim,
      COUNT(DISTINCT sn.id) as source_notebooks
    FROM similar_notebooks sn
    WHERE sn.tags IS NOT NULL AND array_length(sn.tags, 1) > 0
    GROUP BY tag_name
  ),
  current_tags AS (
    -- 获取当前笔记已有的标签
    SELECT UNNEST(tags) as existing_tag
    FROM current_notebook
    WHERE tags IS NOT NULL
  )
  SELECT 
    ts.tag_name,
    ts.tag_frequency,
    ts.avg_sim,
    ts.source_notebooks::int,
    -- 综合置信度评分：频率 * 平均相似度 * 来源数量权重
    (ts.tag_frequency::float * ts.avg_sim * LOG(ts.source_notebooks + 1)) as conf_score
  FROM tag_stats ts
  WHERE 
    -- 排除已有标签
    ts.tag_name NOT IN (SELECT existing_tag FROM current_tags)
  ORDER BY 
    conf_score DESC,
    ts.tag_frequency DESC
  LIMIT p_max_suggestions;
END;
$$;

-- 2. 获取项目热门标签
CREATE OR REPLACE FUNCTION get_popular_tags_in_project(
  p_project_id uuid,
  p_user_id uuid,
  p_limit int DEFAULT 10
)
RETURNS TABLE (
  tag text,
  usage_count bigint,
  last_used timestamptz
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    UNNEST(n.tags) as tag_name,
    COUNT(*) as count,
    MAX(n.updated_at) as last_used
  FROM notebooks n
  WHERE 
    n.project_id = p_project_id
    AND n.user_id = p_user_id
    AND n.tags IS NOT NULL
    AND array_length(n.tags, 1) > 0
    AND n.is_archived IS NOT TRUE
  GROUP BY tag_name
  ORDER BY 
    count DESC,
    last_used DESC
  LIMIT p_limit;
END;
$$;

-- 3. 获取用户全局热门标签
CREATE OR REPLACE FUNCTION get_popular_tags_for_user(
  p_user_id uuid,
  p_limit int DEFAULT 10
)
RETURNS TABLE (
  tag text,
  usage_count bigint,
  last_used timestamptz,
  project_count bigint
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    UNNEST(n.tags) as tag_name,
    COUNT(*) as count,
    MAX(n.updated_at) as last_used,
    COUNT(DISTINCT n.project_id) as proj_count
  FROM notebooks n
  WHERE 
    n.user_id = p_user_id
    AND n.tags IS NOT NULL
    AND array_length(n.tags, 1) > 0
    AND n.is_archived IS NOT TRUE
  GROUP BY tag_name
  ORDER BY 
    count DESC,
    last_used DESC
  LIMIT p_limit;
END;
$$;

-- 4. 获取标签共现推荐（经常一起使用的标签）
CREATE OR REPLACE FUNCTION get_co_occurring_tags(
  p_existing_tags text[],
  p_user_id uuid,
  p_limit int DEFAULT 5
)
RETURNS TABLE (
  tag text,
  co_occurrence_count bigint,
  confidence float
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  WITH notebooks_with_any_tag AS (
    -- 找到包含任意指定标签的笔记
    SELECT 
      n.id,
      n.tags
    FROM notebooks n
    WHERE 
      n.user_id = p_user_id
      AND n.tags && p_existing_tags  -- 数组重叠运算符
      AND n.is_archived IS NOT TRUE
  ),
  tag_pairs AS (
    -- 展开所有标签
    SELECT 
      UNNEST(tags) as tag_name
    FROM notebooks_with_any_tag
    WHERE tags IS NOT NULL
  )
  SELECT 
    tp.tag_name,
    COUNT(*) as co_count,
    (COUNT(*)::float / (SELECT COUNT(*) FROM notebooks_with_any_tag)) as conf
  FROM tag_pairs tp
  WHERE 
    -- 排除已有标签
    tp.tag_name != ALL(p_existing_tags)
  GROUP BY tp.tag_name
  ORDER BY 
    co_count DESC,
    conf DESC
  LIMIT p_limit;
END;
$$;

-- 5. 添加注释
COMMENT ON FUNCTION suggest_tags_from_similar_notebooks IS '
基于相似笔记推荐标签
- 查找内容相似的笔记
- 统计这些笔记中的标签使用频率
- 计算综合置信度评分
- 排除当前笔记已有的标签
';

COMMENT ON FUNCTION get_popular_tags_in_project IS '
获取项目中的热门标签
- 统计项目内标签使用频率
- 按使用次数和最近使用时间排序
';

COMMENT ON FUNCTION get_popular_tags_for_user IS '
获取用户的全局热门标签
- 统计用户所有笔记的标签
- 包含跨项目使用统计
';

COMMENT ON FUNCTION get_co_occurring_tags IS '
获取标签共现推荐
- 基于已有标签推荐经常一起使用的其他标签
- 计算共现频率和置信度
';

-- 6. 授权
GRANT EXECUTE ON FUNCTION suggest_tags_from_similar_notebooks TO authenticated;
GRANT EXECUTE ON FUNCTION get_popular_tags_in_project TO authenticated;
GRANT EXECUTE ON FUNCTION get_popular_tags_for_user TO authenticated;
GRANT EXECUTE ON FUNCTION get_co_occurring_tags TO authenticated;
