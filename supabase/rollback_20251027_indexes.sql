-- =====================================================
-- 回滚 2025-10-27 创建的性能优化索引
-- 执行说明: 在 Supabase Dashboard SQL Editor 中执行
-- =====================================================

-- 删除 Projects 表索引
DROP INDEX IF EXISTS idx_projects_archived_created_by_created_at;
DROP INDEX IF EXISTS idx_projects_archived_group_created_at;
DROP INDEX IF EXISTS idx_projects_archived_featured_updated;
DROP INDEX IF EXISTS idx_projects_category_pinned;

-- 删除 Tasks 表索引
DROP INDEX IF EXISTS idx_tasks_project_status_due_date;
DROP INDEX IF EXISTS idx_tasks_project_created_at;

-- 删除 Project Members 表索引
DROP INDEX IF EXISTS idx_project_members_project_owner;

-- 删除 Notebooks 表索引
DROP INDEX IF EXISTS idx_notebooks_project_document_type;

-- 删除 Project Budgets 表索引
DROP INDEX IF EXISTS idx_project_budgets_project_cover;

-- 验证索引已删除
SELECT
  schemaname,
  tablename,
  indexname
FROM pg_indexes
WHERE schemaname = 'public'
  AND (
    indexname LIKE 'idx_projects_archived%'
    OR indexname LIKE 'idx_projects_category_pinned'
    OR indexname LIKE 'idx_tasks_project_status_due_date'
    OR indexname LIKE 'idx_tasks_project_created_at'
    OR indexname LIKE 'idx_project_members_project_owner'
    OR indexname LIKE 'idx_notebooks_project_document%'
    OR indexname LIKE 'idx_project_budgets_project_cover'
  )
ORDER BY tablename, indexname;

-- 如果上面的查询返回空结果，说明所有索引已成功删除
