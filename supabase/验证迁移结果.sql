-- =====================================================
-- Day 11 迁移结果验证 SQL
-- =====================================================
-- 验证所有迁移是否成功执行
-- 检查索引、函数、触发器等是否正确创建

-- =====================================================
-- 1. 检查索引是否创建成功
-- =====================================================
SELECT
    schemaname,
    tablename,
    indexname,
    indexdef
FROM pg_indexes
WHERE schemaname = 'public'
AND indexname LIKE 'idx_%'
ORDER BY tablename, indexname;

-- =====================================================
-- 2. 检查函数是否创建成功
-- =====================================================
SELECT
    n.nspname AS schema_name,
    p.proname AS function_name,
    pg_get_function_arguments(p.oid) AS arguments,
    pg_get_function_result(p.oid) AS return_type,
    CASE
        WHEN p.provolatile = 'i' THEN 'IMMUTABLE'
        WHEN p.provolatile = 's' THEN 'STABLE'
        WHEN p.provolatile = 'v' THEN 'VOLATILE'
    END AS volatility
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public'
AND p.proname IN (
    'update_updated_at',
    'calculate_project_progress',
    'update_project_progress'
)
ORDER BY p.proname;

-- =====================================================
-- 3. 检查触发器是否创建成功
-- =====================================================
SELECT
    t.tgname AS trigger_name,
    c.relname AS table_name,
    p.proname AS function_name,
    CASE t.tgenabled
        WHEN 'O' THEN 'enabled'
        WHEN 'D' THEN 'disabled'
        ELSE 'unknown'
    END AS status
FROM pg_trigger t
JOIN pg_class c ON t.tgrelid = c.oid
JOIN pg_proc p ON t.tgfoid = p.oid
WHERE c.relnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
AND NOT t.tgisinternal
ORDER BY c.relname, t.tgname;

-- =====================================================
-- 4. 检查 RLS 策略
-- =====================================================
SELECT
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- =====================================================
-- 5. 检查表结构（关键字段）
-- =====================================================
SELECT
    table_name,
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name IN (
    'projects', 'tasks', 'subtasks', 'notebooks',
    'project_budgets', 'time_entries', 'files',
    'ai_conversations', 'ai_feature_configs'
)
AND column_name IN ('id', 'created_by', 'created_at', 'updated_at', 'progress')
ORDER BY table_name, ordinal_position;

-- =====================================================
-- 6. 检查外键约束
-- =====================================================
SELECT
    tc.table_name,
    kcu.column_name,
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name,
    rc.delete_rule,
    rc.update_rule
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
    AND tc.table_schema = kcu.table_schema
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
    AND ccu.table_schema = tc.table_schema
JOIN information_schema.referential_constraints AS rc
    ON rc.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY'
AND tc.table_schema = 'public'
ORDER BY tc.table_name, kcu.column_name;

-- =====================================================
-- 7. 检查表权限（验证 RLS 是否启用）
-- =====================================================
SELECT
    schemaname,
    tablename,
    tableowner,
    CASE
        WHEN rowsecurity THEN 'enabled'
        ELSE 'disabled'
    END AS rls_status
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- =====================================================
-- 8. 检查性能相关配置
-- =====================================================
-- 检查表统计信息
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
ORDER BY n_live_tup DESC;

-- =====================================================
-- 9. 检查索引使用情况
-- =====================================================
SELECT
    schemaname,
    tablename,
    indexname,
    idx_scan AS index_scans,
    idx_tup_read AS tuples_read,
    idx_tup_fetch AS tuples_fetched
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
ORDER BY idx_scan DESC;

-- =====================================================
-- 10. 测试数据完整性
-- =====================================================
-- 检查是否存在孤立记录（外键约束是否生效）
SELECT
    'projects' AS table_name,
    COUNT(*) AS orphaned_records
FROM projects p
WHERE NOT EXISTS (
    SELECT 1 FROM auth.users u WHERE u.id = p.created_by
)
UNION ALL
SELECT
    'tasks' AS table_name,
    COUNT(*) AS orphaned_records
FROM tasks t
WHERE NOT EXISTS (
    SELECT 1 FROM projects p WHERE p.id = t.project_id
)
UNION ALL
SELECT
    'subtasks' AS table_name,
    COUNT(*) AS orphaned_records
FROM subtasks s
WHERE NOT EXISTS (
    SELECT 1 FROM tasks t WHERE t.id = s.task_id
);

-- =====================================================
-- 11. 检查 UUID 生成是否正常
-- =====================================================
SELECT
    'uuid_generate_v4()' AS function_name,
    uuid_generate_v4() AS sample_uuid,
    CASE
        WHEN uuid_generate_v4()::text ~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
        THEN 'valid'
        ELSE 'invalid'
    END AS validation_status;

-- =====================================================
-- 12. 性能测试：模拟查询
-- =====================================================
-- 测试索引性能（EXPLAIN ANALYZE）
EXPLAIN ANALYZE
SELECT * FROM projects
WHERE created_by = (SELECT id FROM auth.users LIMIT 1)
ORDER BY created_at DESC
LIMIT 10;

-- 测试复杂查询性能
EXPLAIN ANALYZE
SELECT
    p.*,
    COUNT(t.id) AS task_count,
    SUM(CASE WHEN t.status = 'done' THEN 1 ELSE 0 END) AS completed_tasks
FROM projects p
LEFT JOIN tasks t ON p.id = t.project_id
WHERE p.created_by = (SELECT id FROM auth.users LIMIT 1)
GROUP BY p.id
ORDER BY p.created_at DESC;
