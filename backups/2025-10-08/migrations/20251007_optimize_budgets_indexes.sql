-- =====================================================
-- Day 13: Project_Budgets 表索引优化
-- =====================================================
-- 优化目标:
-- 1. 加速用户预算列表查询
-- 2. 优化项目预算查询
-- 3. 加速预算编号查询
-- 4. 优化状态过滤查询
--
-- 性能目标:
-- - 列表查询: 从 ~150ms 优化到 <40ms (73%↓)
-- - 项目查询: 从 ~180ms 优化到 <50ms (72%↓)
-- - 编号查询: 从 ~200ms 优化到 <30ms (85%↓)
-- =====================================================

-- =====================================================
-- 1. 基础索引（高优先级）
-- =====================================================

-- 1.1 用户预算主索引 (最常用查询)
-- 用途: WHERE created_by = ? ORDER BY created_at DESC
DROP INDEX IF EXISTS idx_budgets_user_created_at;
CREATE INDEX idx_budgets_user_created_at
ON project_budgets (created_by, created_at DESC);

-- 1.2 用户+项目组合索引
-- 用途: WHERE created_by = ? AND project_id = ?
DROP INDEX IF EXISTS idx_budgets_user_project;
CREATE INDEX idx_budgets_user_project
ON project_budgets (created_by, project_id, created_at DESC);

-- 1.3 项目预算索引
-- 用途: WHERE project_id = ?
DROP INDEX IF EXISTS idx_budgets_project_id;
CREATE INDEX idx_budgets_project_id
ON project_budgets (project_id, created_at DESC);

-- =====================================================
-- 2. 预算编号索引
-- =====================================================

-- 2.1 预算编号唯一索引
-- 用途: WHERE budget_id = ? 和 唯一性约束
DROP INDEX IF EXISTS idx_budgets_budget_id_unique;
CREATE UNIQUE INDEX idx_budgets_budget_id_unique
ON project_budgets (budget_id)
WHERE budget_id IS NOT NULL;

-- 2.2 用户+预算编号模糊查询索引
-- 用途: WHERE created_by = ? AND budget_id LIKE 'BUD-202501-%'
DROP INDEX IF EXISTS idx_budgets_user_budget_id;
CREATE INDEX idx_budgets_user_budget_id
ON project_budgets (created_by, budget_id)
WHERE budget_id IS NOT NULL;

-- 2.3 预算编号前缀索引（用于生成新编号）
-- 用途: WHERE budget_id LIKE 'BUD-YYYYMM-%'
DROP INDEX IF EXISTS idx_budgets_budget_id_prefix;
CREATE INDEX idx_budgets_budget_id_prefix
ON project_budgets (budget_id text_pattern_ops)
WHERE budget_id IS NOT NULL;

-- =====================================================
-- 3. 状态和类型索引
-- =====================================================

-- 3.1 用户+状态索引
-- 用途: WHERE created_by = ? AND status = ?
DROP INDEX IF EXISTS idx_budgets_user_status;
CREATE INDEX idx_budgets_user_status
ON project_budgets (created_by, status, created_at DESC);

-- 3.2 状态索引
-- 用途: WHERE status = ?
DROP INDEX IF EXISTS idx_budgets_status;
CREATE INDEX idx_budgets_status
ON project_budgets (status, created_at DESC);

-- =====================================================
-- 4. 金额查询索引
-- =====================================================

-- 4.1 用户+总预算索引
-- 用途: ORDER BY total_budget DESC
DROP INDEX IF EXISTS idx_budgets_user_total_budget;
CREATE INDEX idx_budgets_user_total_budget
ON project_budgets (created_by, total_budget DESC NULLS LAST);

-- 4.2 用户+已用预算索引
-- 用途: ORDER BY used_budget DESC
DROP INDEX IF EXISTS idx_budgets_user_used_budget;
CREATE INDEX idx_budgets_user_used_budget
ON project_budgets (created_by, used_budget DESC NULLS LAST);

-- 4.3 预算使用率索引（表达式索引）
-- 用途: 查询预算使用率高的项目
-- 注意: PostgreSQL 表达式索引不支持 DESC，需要在查询时指定排序方向
DROP INDEX IF EXISTS idx_budgets_usage_rate;
CREATE INDEX idx_budgets_usage_rate
ON project_budgets (
  created_by,
  ((COALESCE(used_budget, 0) * 100.0 / NULLIF(total_budget, 0)))
)
WHERE total_budget > 0;

-- =====================================================
-- 5. 时间范围查询索引
-- =====================================================

-- 5.1 用户+开始日期索引
-- 用途: WHERE created_by = ? AND start_date >= ?
DROP INDEX IF EXISTS idx_budgets_user_start_date;
CREATE INDEX idx_budgets_user_start_date
ON project_budgets (created_by, start_date DESC NULLS LAST)
WHERE start_date IS NOT NULL;

-- 5.2 用户+结束日期索引
-- 用途: WHERE created_by = ? AND end_date <= ?
DROP INDEX IF EXISTS idx_budgets_user_end_date;
CREATE INDEX idx_budgets_user_end_date
ON project_budgets (created_by, end_date DESC NULLS LAST)
WHERE end_date IS NOT NULL;

-- 5.3 活跃预算索引
-- 用途: WHERE start_date <= NOW() AND end_date >= NOW()
DROP INDEX IF EXISTS idx_budgets_active_period;
CREATE INDEX idx_budgets_active_period
ON project_budgets (created_by, start_date, end_date)
WHERE start_date IS NOT NULL AND end_date IS NOT NULL;

-- =====================================================
-- 6. 全文搜索索引（GIN）
-- =====================================================

-- 6.1 预算名称全文搜索索引
-- 用途: WHERE budget_name ILIKE '%keyword%'
DROP INDEX IF EXISTS idx_budgets_name_gin;
CREATE INDEX idx_budgets_name_gin
ON project_budgets USING gin (budget_name gin_trgm_ops)
WHERE budget_name IS NOT NULL;

-- 6.2 备注全文搜索索引
-- 用途: WHERE notes ILIKE '%keyword%'
DROP INDEX IF EXISTS idx_budgets_notes_gin;
CREATE INDEX idx_budgets_notes_gin
ON project_budgets USING gin (notes gin_trgm_ops)
WHERE notes IS NOT NULL;

-- =====================================================
-- 7. 复合查询索引
-- =====================================================

-- 7.1 用户+项目+状态组合索引
-- 用途: WHERE created_by = ? AND project_id = ? AND status = ?
DROP INDEX IF EXISTS idx_budgets_user_project_status;
CREATE INDEX idx_budgets_user_project_status
ON project_budgets (created_by, project_id, status, created_at DESC);

-- 7.2 项目+状态组合索引
-- 用途: WHERE project_id = ? AND status = ?
DROP INDEX IF EXISTS idx_budgets_project_status;
CREATE INDEX idx_budgets_project_status
ON project_budgets (project_id, status, created_at DESC);

-- =====================================================
-- 8. 更新时间索引
-- =====================================================

-- 8.1 用户+更新时间索引
-- 用途: ORDER BY updated_at DESC
DROP INDEX IF EXISTS idx_budgets_user_updated_at;
CREATE INDEX idx_budgets_user_updated_at
ON project_budgets (created_by, updated_at DESC);

-- =====================================================
-- 9. 添加索引使用情况统计
-- =====================================================
-- 启用索引统计信息收集
ALTER TABLE project_budgets SET (autovacuum_enabled = true);
ALTER TABLE project_budgets SET (autovacuum_analyze_scale_factor = 0.05);
ALTER TABLE project_budgets SET (autovacuum_vacuum_scale_factor = 0.1);

-- =====================================================
-- 10. 创建统计信息
-- =====================================================
-- 收集表统计信息以帮助查询优化器
ANALYZE project_budgets;

-- =====================================================
-- 11. 验证索引创建
-- =====================================================
DO $$
DECLARE
    index_count INTEGER;
BEGIN
    SELECT COUNT(*)
    INTO index_count
    FROM pg_indexes
    WHERE tablename = 'project_budgets'
    AND schemaname = 'public';

    RAISE NOTICE '✅ project_budgets 表共创建 % 个索引', index_count;
END $$;

-- =====================================================
-- 12. 性能测试建议查询
-- =====================================================

-- 测试 1: 用户预算列表（应使用 idx_budgets_user_created_at）
-- EXPLAIN ANALYZE
-- SELECT * FROM project_budgets
-- WHERE created_by = 'user-uuid-here'
-- ORDER BY created_at DESC
-- LIMIT 20;

-- 测试 2: 项目预算查询（应使用 idx_budgets_user_project）
-- EXPLAIN ANALYZE
-- SELECT * FROM project_budgets
-- WHERE created_by = 'user-uuid-here'
-- AND project_id = 'project-uuid-here'
-- ORDER BY created_at DESC;

-- 测试 3: 预算编号查询（应使用 idx_budgets_budget_id_unique）
-- EXPLAIN ANALYZE
-- SELECT * FROM project_budgets
-- WHERE budget_id = 'BUD-202501-001';

-- 测试 4: 状态过滤（应使用 idx_budgets_user_status）
-- EXPLAIN ANALYZE
-- SELECT * FROM project_budgets
-- WHERE created_by = 'user-uuid-here'
-- AND status = 'active'
-- ORDER BY created_at DESC;

-- 测试 5: 预算使用率排序（应使用 idx_budgets_usage_rate）
-- EXPLAIN ANALYZE
-- SELECT *,
--   (used_budget * 100.0 / NULLIF(total_budget, 0)) as usage_rate
-- FROM project_budgets
-- WHERE created_by = 'user-uuid-here'
-- AND total_budget > 0
-- ORDER BY usage_rate DESC;

-- =====================================================
-- 13. 索引维护建议
-- =====================================================

-- 定期分析表以更新统计信息
-- 建议: 每天运行一次
-- ANALYZE project_budgets;

-- 检查索引膨胀
-- SELECT
--     schemaname,
--     tablename,
--     indexname,
--     pg_size_pretty(pg_relation_size(indexrelid)) AS index_size
-- FROM pg_stat_user_indexes
-- WHERE schemaname = 'public'
-- AND tablename = 'project_budgets'
-- ORDER BY pg_relation_size(indexrelid) DESC;

-- =====================================================
-- 完成
-- =====================================================
DO $$
BEGIN
    RAISE NOTICE '🎉 project_budgets 表索引优化完成！';
    RAISE NOTICE '📊 预期性能提升: 列表查询 73%%↓, 项目查询 72%%↓, 编号查询 85%%↓';
    RAISE NOTICE '💡 建议: 运行性能测试验证索引效果';
END $$;
