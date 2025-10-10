-- 知识图谱数据获取函数
-- 创建日期: 2025-10-10
-- 描述: 高效获取笔记关联关系，用于构建知识图谱

-- 获取笔记网络数据（节点和边）
CREATE OR REPLACE FUNCTION get_knowledge_graph_data(
  p_user_id uuid,
  p_project_id uuid DEFAULT NULL,
  p_min_similarity float DEFAULT 0.6,
  p_max_nodes int DEFAULT 50
)
RETURNS jsonb
LANGUAGE plpgsql
AS $$
DECLARE
  result jsonb;
  nodes_data jsonb;
  edges_data jsonb;
BEGIN
  -- 1. 获取符合条件的笔记作为节点
  WITH filtered_notebooks AS (
    SELECT 
      id,
      title,
      type,
      tags,
      project_id,
      content_embedding_v4,
      created_at,
      updated_at
    FROM notebooks
    WHERE 
      user_id = p_user_id
      AND content_embedding_v4 IS NOT NULL
      AND is_archived = false
      AND (p_project_id IS NULL OR project_id = p_project_id)
    ORDER BY updated_at DESC
    LIMIT p_max_nodes
  ),
  -- 2. 计算所有节点对之间的相似度
  similarity_pairs AS (
    SELECT 
      n1.id as source_id,
      n2.id as target_id,
      n1.title as source_title,
      n2.title as target_title,
      1 - (n1.content_embedding_v4 <=> n2.content_embedding_v4) as similarity
    FROM filtered_notebooks n1
    CROSS JOIN filtered_notebooks n2
    WHERE 
      n1.id < n2.id  -- 避免重复和自连接
      AND 1 - (n1.content_embedding_v4 <=> n2.content_embedding_v4) >= p_min_similarity
  ),
  -- 3. 统计每个节点的连接数
  node_degrees AS (
    SELECT 
      node_id,
      COUNT(*) as degree
    FROM (
      SELECT source_id as node_id FROM similarity_pairs
      UNION ALL
      SELECT target_id as node_id FROM similarity_pairs
    ) as all_connections
    GROUP BY node_id
  ),
  -- 4. 构建节点数据
  nodes AS (
    SELECT jsonb_agg(
      jsonb_build_object(
        'id', fn.id,
        'label', fn.title,
        'type', fn.type,
        'tags', fn.tags,
        'projectId', fn.project_id,
        'degree', COALESCE(nd.degree, 0),
        'createdAt', fn.created_at,
        'updatedAt', fn.updated_at
      )
    ) as data
    FROM filtered_notebooks fn
    LEFT JOIN node_degrees nd ON fn.id = nd.node_id
    WHERE nd.degree IS NOT NULL  -- 只包含有连接的节点
  ),
  -- 5. 构建边数据
  edges AS (
    SELECT jsonb_agg(
      jsonb_build_object(
        'id', source_id || '-' || target_id,
        'source', source_id,
        'target', target_id,
        'similarity', similarity,
        'label', ROUND((similarity * 100)::numeric, 0)::text || '%'
      )
    ) as data
    FROM similarity_pairs
  )
  SELECT jsonb_build_object(
    'nodes', COALESCE((SELECT data FROM nodes), '[]'::jsonb),
    'edges', COALESCE((SELECT data FROM edges), '[]'::jsonb),
    'metadata', jsonb_build_object(
      'totalNodes', (SELECT COUNT(*) FROM node_degrees),
      'totalEdges', (SELECT COUNT(*) FROM similarity_pairs),
      'minSimilarity', p_min_similarity,
      'projectId', p_project_id
    )
  ) INTO result;

  RETURN result;
END;
$$;

-- 添加注释
COMMENT ON FUNCTION get_knowledge_graph_data IS '
获取知识图谱数据（节点和边）
- 高效计算所有笔记对之间的相似度
- 返回 JSON 格式的节点和边数据
- 自动过滤孤立节点
- 计算节点度数
';

-- 授权
GRANT EXECUTE ON FUNCTION get_knowledge_graph_data TO authenticated;
