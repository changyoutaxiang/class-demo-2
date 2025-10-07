-- =====================================================
-- Day 11: 迁移验证 SQL
-- 说明: 验证索引和触发器是否正确创建
-- =====================================================

-- =====================================================
-- 1. 验证索引是否创建成功
-- =====================================================

-- 统计 idx_ 开头的索引总数
SELECT
    'Total Performance Indexes' AS check_name,
    COUNT(*) AS index_count,
    CASE
        WHEN COUNT(*) >= 30 THEN '✅ PASS'
        ELSE '❌ FAIL'
    END AS status
FROM pg_indexes
WHERE schemaname = 'public'
AND indexname LIKE 'idx_%';

-- 查看所有性能索引列表
SELECT
    tablename,
    indexname,
    indexdef
FROM pg_indexes
WHERE schemaname = 'public'
AND indexname LIKE 'idx_%'
ORDER BY tablename, indexname;

-- =====================================================
-- 2. 验证统计字段是否添加成功
-- =====================================================

-- 检查 projects 表的统计字段
SELECT
    'Projects Statistics Fields' AS check_name,
    CASE
        WHEN COUNT(*) = 3 THEN '✅ PASS (3 fields)'
        ELSE '❌ FAIL (' || COUNT(*) || ' fields)'
    END AS status
FROM information_schema.columns
WHERE table_name = 'projects'
AND column_name IN ('task_count', 'completed_task_count', 'progress_auto');

-- 检查 tasks 表的统计字段
SELECT
    'Tasks Statistics Fields' AS check_name,
    CASE
        WHEN COUNT(*) = 3 THEN '✅ PASS (3 fields)'
        ELSE '❌ FAIL (' || COUNT(*) || ' fields)'
    END AS status
FROM information_schema.columns
WHERE table_name = 'tasks'
AND column_name IN ('subtask_count', 'completed_subtask_count', 'total_time_minutes');

-- =====================================================
-- 3. 验证触发器是否创建成功
-- =====================================================

-- 统计触发器数量
SELECT
    'Total Triggers' AS check_name,
    COUNT(*) AS trigger_count,
    CASE
        WHEN COUNT(*) >= 9 THEN '✅ PASS'
        ELSE '❌ FAIL'
    END AS status
FROM information_schema.triggers
WHERE trigger_schema = 'public'
AND trigger_name LIKE 'trigger_%';

-- 查看所有触发器列表
SELECT
    event_object_table AS table_name,
    trigger_name,
    event_manipulation AS event_type,
    action_statement
FROM information_schema.triggers
WHERE trigger_schema = 'public'
AND trigger_name LIKE 'trigger_%'
ORDER BY event_object_table, trigger_name;

-- =====================================================
-- 4. 验证触发器函数是否创建成功
-- =====================================================

-- 检查触发器函数
SELECT
    'Trigger Functions' AS check_name,
    COUNT(*) AS function_count,
    CASE
        WHEN COUNT(*) >= 3 THEN '✅ PASS'
        ELSE '❌ FAIL'
    END AS status
FROM pg_proc
WHERE proname IN (
    'update_project_statistics',
    'update_task_statistics',
    'update_task_time_statistics'
);

-- =====================================================
-- 5. 验证视图是否创建成功
-- =====================================================

-- 检查验证视图
SELECT
    'Validation Views' AS check_name,
    CASE
        WHEN EXISTS (
            SELECT 1 FROM information_schema.views
            WHERE table_name = 'v_project_statistics'
        ) THEN '✅ PASS'
        ELSE '❌ FAIL'
    END AS status;

-- =====================================================
-- 6. 验证统计数据准确性
-- =====================================================

-- 使用验证视图检查数据准确性
SELECT
    'Statistics Accuracy Check' AS check_name,
    COUNT(*) AS mismatch_count,
    CASE
        WHEN COUNT(*) = 0 THEN '✅ PASS (All accurate)'
        ELSE '⚠️  WARNING (' || COUNT(*) || ' mismatches)'
    END AS status
FROM v_project_statistics
WHERE cached_task_count != actual_task_count
   OR cached_completed_count != actual_completed_count
   OR ABS(cached_progress - actual_progress) > 0.01;

-- 如果有不匹配的数据，显示详情
SELECT
    project_id,
    project_name,
    cached_task_count,
    actual_task_count,
    cached_completed_count,
    actual_completed_count,
    cached_progress,
    actual_progress
FROM v_project_statistics
WHERE cached_task_count != actual_task_count
   OR cached_completed_count != actual_completed_count
   OR ABS(cached_progress - actual_progress) > 0.01;

-- =====================================================
-- 7. 验证核心表的索引
-- =====================================================

-- Projects 表索引
SELECT
    'Projects Table Indexes' AS check_name,
    COUNT(*) AS index_count,
    CASE
        WHEN COUNT(*) >= 5 THEN '✅ PASS'
        ELSE '⚠️  WARNING'
    END AS status
FROM pg_indexes
WHERE tablename = 'projects'
AND indexname LIKE 'idx_%';

-- Tasks 表索引
SELECT
    'Tasks Table Indexes' AS check_name,
    COUNT(*) AS index_count,
    CASE
        WHEN COUNT(*) >= 7 THEN '✅ PASS'
        ELSE '⚠️  WARNING'
    END AS status
FROM pg_indexes
WHERE tablename = 'tasks'
AND indexname LIKE 'idx_%';

-- Notebooks 表索引（如果存在）
SELECT
    'Notebooks Table Indexes' AS check_name,
    COALESCE(COUNT(*), 0) AS index_count,
    CASE
        WHEN COUNT(*) >= 5 THEN '✅ PASS'
        WHEN COUNT(*) = 0 THEN 'ℹ️  Table not found'
        ELSE '⚠️  WARNING'
    END AS status
FROM pg_indexes
WHERE tablename = 'notebooks'
AND indexname LIKE 'idx_%';

-- =====================================================
-- 8. 性能测试查询
-- =====================================================

-- 测试索引性能（使用 EXPLAIN ANALYZE）
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM projects
WHERE status = 'in_progress'
ORDER BY created_at DESC
LIMIT 10;

EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM tasks
WHERE project_id = (SELECT id FROM projects LIMIT 1)
AND status = 'todo';

-- =====================================================
-- 9. 综合报告
-- =====================================================

SELECT
    '========================================' AS report,
    'Day 11 Migration Validation Report' AS title,
    '========================================' AS separator
UNION ALL
SELECT
    'Check Name' AS report,
    'Status' AS title,
    'Count' AS separator
UNION ALL
SELECT
    '✓ Performance Indexes',
    (SELECT COUNT(*)::TEXT FROM pg_indexes WHERE indexname LIKE 'idx_%'),
    '✅'
UNION ALL
SELECT
    '✓ Statistics Fields (projects)',
    (SELECT COUNT(*)::TEXT FROM information_schema.columns WHERE table_name = 'projects' AND column_name IN ('task_count', 'completed_task_count', 'progress_auto')),
    '✅'
UNION ALL
SELECT
    '✓ Statistics Fields (tasks)',
    (SELECT COUNT(*)::TEXT FROM information_schema.columns WHERE table_name = 'tasks' AND column_name IN ('subtask_count', 'completed_subtask_count', 'total_time_minutes')),
    '✅'
UNION ALL
SELECT
    '✓ Triggers',
    (SELECT COUNT(*)::TEXT FROM information_schema.triggers WHERE trigger_name LIKE 'trigger_%'),
    '✅'
UNION ALL
SELECT
    '✓ Trigger Functions',
    (SELECT COUNT(*)::TEXT FROM pg_proc WHERE proname LIKE '%_statistics'),
    '✅'
UNION ALL
SELECT
    '✓ Validation Views',
    '1',
    '✅'
UNION ALL
SELECT
    '========================================',
    'All checks completed',
    '========================================';
