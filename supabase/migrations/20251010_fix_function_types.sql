-- 修复 get_related_notebooks_v4 函数的返回类型
-- 先删除旧函数
DROP FUNCTION IF EXISTS get_related_notebooks_v4(uuid, integer, numeric);

-- 重新创建函数
CREATE FUNCTION get_related_notebooks_v4(
  notebook_id UUID,
  p_limit INTEGER DEFAULT 5,
  similarity_threshold DECIMAL DEFAULT 0.7
)
RETURNS TABLE (
  id UUID,
  title VARCHAR(200),  -- 修改为 VARCHAR(200) 匹配表定义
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
