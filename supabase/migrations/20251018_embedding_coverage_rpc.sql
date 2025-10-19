-- S1.4 向量覆盖率统计 RPC 函数
-- 用于监控仪表盘展示每个实体类型的向量覆盖率
-- ✅ 优化版本: 使用 SECURITY INVOKER + SQL 语言 + UNION ALL

CREATE OR REPLACE FUNCTION get_embedding_coverage()
RETURNS TABLE (
  entity_type TEXT,
  total_entities BIGINT,
  entities_with_embeddings BIGINT,
  coverage_percentage NUMERIC
)
LANGUAGE sql
SECURITY INVOKER  -- ✅ 以调用者权限运行，受 RLS 保护
STABLE  -- ✅ 标记为稳定函数，允许查询优化器缓存结果
AS $$
  -- 笔记本覆盖率
  SELECT
    'notebook'::TEXT AS entity_type,
    COUNT(DISTINCT n.id)::BIGINT AS total_entities,
    COUNT(DISTINCT CASE WHEN ve.id IS NOT NULL THEN n.id END)::BIGINT AS entities_with_embeddings,
    ROUND(
      (COUNT(DISTINCT CASE WHEN ve.id IS NOT NULL THEN n.id END)::NUMERIC /
       NULLIF(COUNT(DISTINCT n.id)::NUMERIC, 0)) * 100,
      2
    ) AS coverage_percentage
  FROM notebooks n
  LEFT JOIN vector_embeddings ve ON ve.entity_type = 'notebook' AND ve.entity_id = n.id
  -- ✅ RLS 会自动过滤，无需显式 WHERE created_by = auth.uid()

  UNION ALL

  -- 项目覆盖率
  SELECT
    'project'::TEXT AS entity_type,
    COUNT(DISTINCT p.id)::BIGINT AS total_entities,
    COUNT(DISTINCT CASE WHEN ve.id IS NOT NULL THEN p.id END)::BIGINT AS entities_with_embeddings,
    ROUND(
      (COUNT(DISTINCT CASE WHEN ve.id IS NOT NULL THEN p.id END)::NUMERIC /
       NULLIF(COUNT(DISTINCT p.id)::NUMERIC, 0)) * 100,
      2
    ) AS coverage_percentage
  FROM projects p
  LEFT JOIN vector_embeddings ve ON ve.entity_type = 'project' AND ve.entity_id = p.id

  UNION ALL

  -- 任务覆盖率
  SELECT
    'task'::TEXT AS entity_type,
    COUNT(DISTINCT t.id)::BIGINT AS total_entities,
    COUNT(DISTINCT CASE WHEN ve.id IS NOT NULL THEN t.id END)::BIGINT AS entities_with_embeddings,
    ROUND(
      (COUNT(DISTINCT CASE WHEN ve.id IS NOT NULL THEN t.id END)::NUMERIC /
       NULLIF(COUNT(DISTINCT t.id)::NUMERIC, 0)) * 100,
      2
    ) AS coverage_percentage
  FROM tasks t
  LEFT JOIN vector_embeddings ve ON ve.entity_type = 'task' AND ve.entity_id = t.id;
$$;

-- ✅ 添加注释
COMMENT ON FUNCTION get_embedding_coverage() IS
  'S1.4 获取当前用户的向量覆盖率统计 (notebook/project/task)';

-- ✅ 添加权限控制 - 只允许认证用户调用
REVOKE EXECUTE ON FUNCTION get_embedding_coverage() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_embedding_coverage() TO authenticated;
