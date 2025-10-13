-- ========================================
-- 测试项目文档功能的完整数据流
-- ========================================

-- 1. 检查 notebooks 表结构
SELECT
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'notebooks'
  AND column_name IN ('id', 'title', 'project_id', 'document_type')
ORDER BY ordinal_position;

-- 2. 检查已标记文档类型的笔记数量
SELECT
  document_type,
  COUNT(*) as count
FROM notebooks
WHERE document_type IS NOT NULL
GROUP BY document_type;

-- 3. 检查项目-笔记关联（完整的文档链路）
SELECT
  p.id AS project_id,
  p.name AS project_name,
  p.is_archived,
  COUNT(n.id) AS notebook_count,
  COUNT(CASE WHEN n.document_type IS NOT NULL THEN 1 END) AS document_count,
  STRING_AGG(
    CASE
      WHEN n.document_type IS NOT NULL
      THEN CONCAT(n.document_type, ':', n.title)
    END,
    ', '
  ) AS documents
FROM projects p
LEFT JOIN notebooks n ON p.id = n.project_id
WHERE p.is_archived = false
GROUP BY p.id, p.name, p.is_archived
HAVING COUNT(CASE WHEN n.document_type IS NOT NULL THEN 1 END) > 0
ORDER BY p.name;

-- 4. 模拟 getProjects() 的查询（验证数据结构）
SELECT
  p.id,
  p.name,
  json_agg(
    json_build_object(
      'id', n.id,
      'title', n.title,
      'document_type', n.document_type
    )
  ) FILTER (WHERE n.document_type IS NOT NULL) AS project_documents
FROM projects p
LEFT JOIN notebooks n ON p.id = n.project_id
WHERE p.is_archived = false
GROUP BY p.id, p.name
HAVING COUNT(CASE WHEN n.document_type IS NOT NULL THEN 1 END) > 0
LIMIT 5;

-- 5. 检查索引是否存在
SELECT
  schemaname,
  tablename,
  indexname,
  indexdef
FROM pg_indexes
WHERE tablename = 'notebooks'
  AND indexname LIKE '%document%';
