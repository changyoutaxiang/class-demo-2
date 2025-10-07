-- =====================================================
-- 验证 Notebooks 表索引创建情况
-- =====================================================

-- 1. 查看所有索引及其大小
SELECT
    schemaname,
    tablename,
    indexname,
    pg_size_pretty(pg_relation_size(indexrelid)) AS index_size,
    idx_scan AS times_used,
    idx_tup_read AS tuples_read,
    idx_tup_fetch AS tuples_fetched
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
AND tablename = 'notebooks'
ORDER BY pg_relation_size(indexrelid) DESC;

-- 2. 统计索引数量
SELECT
    COUNT(*) as total_indexes,
    COUNT(*) FILTER (WHERE indexdef LIKE '%USING gin%') as gin_indexes,
    COUNT(*) FILTER (WHERE indexdef LIKE '%USING btree%' OR indexdef NOT LIKE '%USING%') as btree_indexes
FROM pg_indexes
WHERE schemaname = 'public'
AND tablename = 'notebooks';

-- 3. 查看索引定义
SELECT
    indexname,
    indexdef
FROM pg_indexes
WHERE schemaname = 'public'
AND tablename = 'notebooks'
AND indexname LIKE 'idx_notebooks%'
ORDER BY indexname;

-- 4. 检查表统计信息
SELECT
    schemaname,
    tablename,
    n_live_tup AS live_rows,
    n_dead_tup AS dead_rows,
    last_vacuum,
    last_autovacuum,
    last_analyze,
    last_autoanalyze
FROM pg_stat_user_tables
WHERE schemaname = 'public'
AND tablename = 'notebooks';

-- 5. 测试索引使用情况（EXPLAIN ANALYZE）
-- 注意：需要替换 'user-uuid-here' 为实际的用户 UUID

-- 测试 1: 用户记事本列表（应使用 idx_notebooks_user_updated_at）
EXPLAIN ANALYZE
SELECT * FROM notebooks
WHERE created_by = (SELECT id FROM auth.users LIMIT 1)
AND is_archived = false
ORDER BY updated_at DESC
LIMIT 20;

-- 测试 2: 全文搜索（应使用 idx_notebooks_title_gin）
EXPLAIN ANALYZE
SELECT * FROM notebooks
WHERE created_by = (SELECT id FROM auth.users LIMIT 1)
AND title ILIKE '%项目%'
ORDER BY updated_at DESC
LIMIT 20;

-- 测试 3: 标签过滤（应使用 idx_notebooks_tags_gin）
EXPLAIN ANALYZE
SELECT * FROM notebooks
WHERE created_by = (SELECT id FROM auth.users LIMIT 1)
AND tags @> ARRAY['技术']
ORDER BY updated_at DESC
LIMIT 20;

-- 6. 检查缺失的索引建议（如果有）
SELECT
    schemaname,
    tablename,
    attname,
    n_distinct,
    correlation
FROM pg_stats
WHERE schemaname = 'public'
AND tablename = 'notebooks'
ORDER BY abs(correlation) DESC;
