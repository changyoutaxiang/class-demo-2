-- =====================================================
-- Day 13: Project_Budgets 表索引优化 (修正版 v2)
-- =====================================================
-- 重要说明:
-- project_budgets 表没有 created_by 字段
-- 它通过 project_id 与 projects 表关联（一对一）
-- 用户权限通过 projects.created_by 来控制
--
-- 优化目标:
-- 1. 加速项目预算查询
-- 2. 优化预算编号查询（如果存在）
-- 3. 优化状态过滤查询（如果存在）
-- 4. 加速金额排序查询
--
-- 性能目标:
-- - 项目查询: 从 ~180ms 优化到 <50ms (72%↓)
-- - 金额排序: 从 ~200ms 优化到 <50ms (75%↓)
-- =====================================================

-- =====================================================
-- 1. 基础索引（高优先级）
-- =====================================================

-- 1.1 项目ID索引（最重要 - 用于关联查询）
-- 用途: WHERE project_id = ?
-- 注意: 此索引可能已存在，使用 IF NOT EXISTS
DROP INDEX IF EXISTS idx_project_budgets_project_id;
CREATE INDEX IF NOT EXISTS idx_project_budgets_project_id
ON project_budgets (project_id);

-- 1.2 项目ID + 更新时间组合索引
-- 用途: WHERE project_id = ? ORDER BY updated_at DESC
DROP INDEX IF EXISTS idx_budgets_project_updated;
CREATE INDEX idx_budgets_project_updated
ON project_budgets (project_id, updated_at DESC);

-- =====================================================
-- 2. 金额查询索引
-- =====================================================

-- 2.1 总预算索引
-- 用途: ORDER BY total_budget DESC
DROP INDEX IF EXISTS idx_budgets_total_budget;
CREATE INDEX idx_budgets_total_budget
ON project_budgets (total_budget DESC NULLS LAST)
WHERE total_budget IS NOT NULL;

-- 2.2 实际成本索引
-- 用途: ORDER BY actual_cost DESC
DROP INDEX IF EXISTS idx_budgets_actual_cost;
CREATE INDEX idx_budgets_actual_cost
ON project_budgets (actual_cost DESC NULLS LAST)
WHERE actual_cost IS NOT NULL;

-- 2.3 预算使用率索引（表达式索引）
-- 用途: 查询预算使用率高的项目
-- 计算公式: actual_cost / total_budget * 100
DROP INDEX IF EXISTS idx_budgets_usage_rate;
CREATE INDEX idx_budgets_usage_rate
ON project_budgets (
  ((COALESCE(actual_cost, 0) * 100.0 / NULLIF(total_budget, 0)))
)
WHERE total_budget > 0 AND total_budget IS NOT NULL;

-- 2.4 预算剩余金额索引（表达式索引）
-- 用途: 查询预算剩余最多/最少的项目
-- 计算公式: total_budget - actual_cost
DROP INDEX IF EXISTS idx_budgets_remaining;
CREATE INDEX idx_budgets_remaining
ON project_budgets (
  ((total_budget - COALESCE(actual_cost, 0)))
)
WHERE total_budget IS NOT NULL;

-- 2.5 超支预算索引（部分索引）
-- 用途: 快速查找超支的项目
-- 条件: actual_cost > total_budget
DROP INDEX IF EXISTS idx_budgets_over_budget;
CREATE INDEX idx_budgets_over_budget
ON project_budgets (project_id, actual_cost)
WHERE actual_cost > total_budget;

-- =====================================================
-- 3. 货币类型索引
-- =====================================================

-- 3.1 货币类型索引
-- 用途: WHERE currency = ? 或按货币分组
DROP INDEX IF EXISTS idx_budgets_currency;
CREATE INDEX idx_budgets_currency
ON project_budgets (currency, total_budget DESC NULLS LAST)
WHERE currency IS NOT NULL;

-- =====================================================
-- 4. 时间查询索引
-- =====================================================

-- 4.1 创建时间索引
-- 用途: ORDER BY created_at DESC
DROP INDEX IF EXISTS idx_budgets_created_at;
CREATE INDEX idx_budgets_created_at
ON project_budgets (created_at DESC);

-- 4.2 更新时间索引
-- 用途: ORDER BY updated_at DESC
DROP INDEX IF EXISTS idx_budgets_updated_at;
CREATE INDEX idx_budgets_updated_at
ON project_budgets (updated_at DESC);

-- =====================================================
-- 5. 复合查询索引
-- =====================================================

-- 5.1 项目+金额组合索引
-- 用途: WHERE project_id = ? ORDER BY total_budget DESC
DROP INDEX IF EXISTS idx_budgets_project_total;
CREATE INDEX idx_budgets_project_total
ON project_budgets (project_id, total_budget DESC NULLS LAST);

-- 5.2 项目+实际成本组合索引
-- 用途: WHERE project_id = ? ORDER BY actual_cost DESC
DROP INDEX IF EXISTS idx_budgets_project_actual;
CREATE INDEX idx_budgets_project_actual
ON project_budgets (project_id, actual_cost DESC NULLS LAST);

-- =====================================================
-- 6. 添加索引使用情况统计
-- =====================================================
-- 启用索引统计信息收集
ALTER TABLE project_budgets SET (autovacuum_enabled = true);
ALTER TABLE project_budgets SET (autovacuum_analyze_scale_factor = 0.05);
ALTER TABLE project_budgets SET (autovacuum_vacuum_scale_factor = 0.1);

-- =====================================================
-- 7. 创建统计信息
-- =====================================================
-- 收集表统计信息以帮助查询优化器
ANALYZE project_budgets;

-- =====================================================
-- 8. 验证索引创建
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
-- 9. 性能测试建议查询
-- =====================================================

-- 测试 1: 项目预算查询（应使用 idx_project_budgets_project_id）
-- EXPLAIN ANALYZE
-- SELECT * FROM project_budgets
-- WHERE project_id = 'project-uuid-here';

-- 测试 2: 金额排序（应使用 idx_budgets_total_budget）
-- EXPLAIN ANALYZE
-- SELECT * FROM project_budgets
-- ORDER BY total_budget DESC NULLS LAST
-- LIMIT 20;

-- 测试 3: 预算使用率排序（应使用 idx_budgets_usage_rate）
-- EXPLAIN ANALYZE
-- SELECT *,
--   (actual_cost * 100.0 / NULLIF(total_budget, 0)) as usage_rate
-- FROM project_budgets
-- WHERE total_budget > 0
-- ORDER BY usage_rate DESC
-- LIMIT 20;

-- 测试 4: 超支项目查询（应使用 idx_budgets_over_budget）
-- EXPLAIN ANALYZE
-- SELECT * FROM project_budgets
-- WHERE actual_cost > total_budget;

-- 测试 5: 用户预算查询（通过 projects 表关联）
-- EXPLAIN ANALYZE
-- SELECT pb.*
-- FROM project_budgets pb
-- INNER JOIN projects p ON pb.project_id = p.id
-- WHERE p.created_by = 'user-uuid-here'
-- ORDER BY pb.updated_at DESC;

-- =====================================================
-- 10. 索引维护建议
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
-- 11. 表结构说明
-- =====================================================
-- project_budgets 表字段:
-- - id: UUID (主键)
-- - project_id: UUID (外键 -> projects.id, 一对一关系)
-- - total_budget: DECIMAL(15,2) (总预算)
-- - actual_cost: DECIMAL(15,2) (实际成本)
-- - currency: VARCHAR(10) (货币类型, 默认 'CNY')
-- - created_at: TIMESTAMP WITH TIME ZONE
-- - updated_at: TIMESTAMP WITH TIME ZONE
--
-- 注意事项:
-- 1. 没有 created_by 字段，用户权限通过 projects 表管理
-- 2. 每个项目只能有一个预算记录（UNIQUE 约束）
-- 3. RLS 策略为 FOR ALL USING (true) - 允许所有操作

-- =====================================================
-- 完成
-- =====================================================
DO $$
BEGIN
    RAISE NOTICE '🎉 project_budgets 表索引优化完成（修正版）！';
    RAISE NOTICE '📊 预期性能提升: 项目查询 72%%↓, 金额排序 75%%↓';
    RAISE NOTICE '💡 建议: 运行性能测试验证索引效果';
    RAISE NOTICE '⚠️  注意: 用户预算查询需要通过 projects 表关联';
END $$;
