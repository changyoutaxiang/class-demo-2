-- =====================================================
-- Day 12: Notebooks 表索引优化
-- =====================================================
-- 优化目标:
-- 1. 加速用户记事本列表查询
-- 2. 优化全文搜索性能
-- 3. 加速标签过滤查询
-- 4. 优化排序性能
--
-- 性能目标:
-- - 列表查询: 从 ~200ms 优化到 <50ms (75%↓)
-- - 搜索查询: 从 ~500ms 优化到 <100ms (80%↓)
-- - 标签查询: 从 ~300ms 优化到 <50ms (83%↓)
-- =====================================================

-- =====================================================
-- 1. 基础索引（高优先级）
-- =====================================================

-- 1.1 用户记事本主索引 (最常用查询)
-- 用途: WHERE created_by = ? ORDER BY updated_at DESC
DROP INDEX IF EXISTS idx_notebooks_user_updated_at;
CREATE INDEX idx_notebooks_user_updated_at
ON notebooks (created_by, updated_at DESC, is_archived)
WHERE is_archived = false;

-- 1.2 归档状态索引
-- 用途: WHERE created_by = ? AND is_archived = ?
DROP INDEX IF EXISTS idx_notebooks_user_archived;
CREATE INDEX idx_notebooks_user_archived
ON notebooks (created_by, is_archived, updated_at DESC);

-- 1.3 收藏记事本索引
-- 用途: WHERE created_by = ? AND is_favorite = true
DROP INDEX IF EXISTS idx_notebooks_user_favorite;
CREATE INDEX idx_notebooks_user_favorite
ON notebooks (created_by, is_favorite, updated_at DESC)
WHERE is_favorite = true;

-- =====================================================
-- 2. 关联查询索引
-- =====================================================

-- 2.1 项目记事本索引
-- 用途: WHERE project_id = ?
DROP INDEX IF EXISTS idx_notebooks_project_id;
CREATE INDEX idx_notebooks_project_id
ON notebooks (project_id, updated_at DESC)
WHERE project_id IS NOT NULL;

-- 2.2 任务记事本索引
-- 用途: WHERE task_id = ?
DROP INDEX IF EXISTS idx_notebooks_task_id;
CREATE INDEX idx_notebooks_task_id
ON notebooks (task_id, updated_at DESC)
WHERE task_id IS NOT NULL;

-- 2.3 用户+项目组合索引
-- 用途: WHERE created_by = ? AND project_id = ?
DROP INDEX IF EXISTS idx_notebooks_user_project;
CREATE INDEX idx_notebooks_user_project
ON notebooks (created_by, project_id, updated_at DESC);

-- 2.4 用户+任务组合索引
-- 用途: WHERE created_by = ? AND task_id = ?
DROP INDEX IF EXISTS idx_notebooks_user_task;
CREATE INDEX idx_notebooks_user_task
ON notebooks (created_by, task_id, updated_at DESC);

-- =====================================================
-- 3. 分类和类型索引
-- =====================================================

-- 3.1 类型索引
-- 用途: WHERE created_by = ? AND type = ?
DROP INDEX IF EXISTS idx_notebooks_user_type;
CREATE INDEX idx_notebooks_user_type
ON notebooks (created_by, type, updated_at DESC);

-- 3.2 分类索引
-- 用途: WHERE created_by = ? AND category = ?
DROP INDEX IF EXISTS idx_notebooks_user_category;
CREATE INDEX idx_notebooks_user_category
ON notebooks (created_by, category, updated_at DESC)
WHERE category IS NOT NULL;

-- 3.3 模板索引
-- 用途: WHERE is_template = true
DROP INDEX IF EXISTS idx_notebooks_template;
CREATE INDEX idx_notebooks_template
ON notebooks (is_template, category, updated_at DESC)
WHERE is_template = true;

-- =====================================================
-- 4. 全文搜索索引（GIN）
-- =====================================================

-- 4.1 标题全文搜索索引
-- 用途: WHERE title ILIKE '%keyword%'
DROP INDEX IF EXISTS idx_notebooks_title_gin;
CREATE INDEX idx_notebooks_title_gin
ON notebooks USING gin (title gin_trgm_ops);

-- 4.2 内容全文搜索索引
-- 用途: WHERE content ILIKE '%keyword%'
DROP INDEX IF EXISTS idx_notebooks_content_gin;
CREATE INDEX idx_notebooks_content_gin
ON notebooks USING gin (content gin_trgm_ops);

-- 4.3 标题+内容联合搜索索引（可选，取决于搜索模式）
-- 如果经常同时搜索标题和内容，可以使用这个索引
-- DROP INDEX IF EXISTS idx_notebooks_title_content_gin;
-- CREATE INDEX idx_notebooks_title_content_gin
-- ON notebooks USING gin ((title || ' ' || content) gin_trgm_ops);

-- =====================================================
-- 5. 标签索引（GIN）
-- =====================================================

-- 5.1 标签数组索引
-- 用途: WHERE tags @> ARRAY['tag1', 'tag2']
DROP INDEX IF EXISTS idx_notebooks_tags_gin;
CREATE INDEX idx_notebooks_tags_gin
ON notebooks USING gin (tags);

-- 5.2 用户+标签组合索引
-- 用途: WHERE created_by = ? AND tags @> ?
DROP INDEX IF EXISTS idx_notebooks_user_tags;
CREATE INDEX idx_notebooks_user_tags
ON notebooks (created_by) INCLUDE (tags);

-- =====================================================
-- 6. 时间戳索引
-- =====================================================

-- 6.1 创建时间索引
-- 用途: ORDER BY created_at DESC
DROP INDEX IF EXISTS idx_notebooks_created_at;
CREATE INDEX idx_notebooks_created_at
ON notebooks (created_at DESC);

-- 6.2 更新时间索引（已在用户主索引中包含）
-- DROP INDEX IF EXISTS idx_notebooks_updated_at;
-- CREATE INDEX idx_notebooks_updated_at
-- ON notebooks (updated_at DESC);

-- =====================================================
-- 7. 版本控制索引
-- =====================================================

-- 7.1 版本号索引
-- 用途: 版本历史查询
DROP INDEX IF EXISTS idx_notebooks_version;
CREATE INDEX idx_notebooks_version
ON notebooks (id, version);

-- =====================================================
-- 8. 添加索引使用情况统计
-- =====================================================
-- 启用索引统计信息收集
ALTER TABLE notebooks SET (autovacuum_enabled = true);
ALTER TABLE notebooks SET (autovacuum_analyze_scale_factor = 0.05);
ALTER TABLE notebooks SET (autovacuum_vacuum_scale_factor = 0.1);

-- =====================================================
-- 9. 创建统计信息
-- =====================================================
-- 收集表统计信息以帮助查询优化器
ANALYZE notebooks;

-- =====================================================
-- 10. 验证索引创建
-- =====================================================
-- 查询所有 notebooks 表的索引
DO $$
DECLARE
    index_count INTEGER;
BEGIN
    SELECT COUNT(*)
    INTO index_count
    FROM pg_indexes
    WHERE tablename = 'notebooks'
    AND schemaname = 'public';

    RAISE NOTICE '✅ notebooks 表共创建 % 个索引', index_count;
END $$;

-- =====================================================
-- 11. 性能测试建议查询
-- =====================================================

-- 测试 1: 用户记事本列表（应使用 idx_notebooks_user_updated_at）
-- EXPLAIN ANALYZE
-- SELECT * FROM notebooks
-- WHERE created_by = 'user-uuid-here'
-- AND is_archived = false
-- ORDER BY updated_at DESC
-- LIMIT 20;

-- 测试 2: 全文搜索（应使用 idx_notebooks_title_gin 或 idx_notebooks_content_gin）
-- EXPLAIN ANALYZE
-- SELECT * FROM notebooks
-- WHERE created_by = 'user-uuid-here'
-- AND (title ILIKE '%关键词%' OR content ILIKE '%关键词%')
-- ORDER BY updated_at DESC;

-- 测试 3: 标签过滤（应使用 idx_notebooks_tags_gin）
-- EXPLAIN ANALYZE
-- SELECT * FROM notebooks
-- WHERE created_by = 'user-uuid-here'
-- AND tags @> ARRAY['技术', '前端']
-- ORDER BY updated_at DESC;

-- 测试 4: 项目记事本（应使用 idx_notebooks_user_project）
-- EXPLAIN ANALYZE
-- SELECT * FROM notebooks
-- WHERE created_by = 'user-uuid-here'
-- AND project_id = 'project-uuid-here'
-- ORDER BY updated_at DESC;

-- =====================================================
-- 12. 索引维护建议
-- =====================================================

-- 定期分析表以更新统计信息
-- 建议: 每天运行一次
-- ANALYZE notebooks;

-- 检查索引膨胀
-- SELECT
--     schemaname,
--     tablename,
--     indexname,
--     pg_size_pretty(pg_relation_size(indexrelid)) AS index_size
-- FROM pg_stat_user_indexes
-- WHERE schemaname = 'public'
-- AND tablename = 'notebooks'
-- ORDER BY pg_relation_size(indexrelid) DESC;

-- =====================================================
-- 完成
-- =====================================================
DO $$
BEGIN
    RAISE NOTICE '🎉 notebooks 表索引优化完成！';
    RAISE NOTICE '📊 预期性能提升: 列表查询 75%%↓, 搜索 80%%↓, 标签过滤 83%%↓';
    RAISE NOTICE '💡 建议: 运行性能测试验证索引效果';
END $$;
