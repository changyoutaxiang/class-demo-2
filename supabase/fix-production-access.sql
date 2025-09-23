-- ========================================
-- 生产环境数据访问修复
-- 专为解决Vercel部署后数据不显示问题
-- ========================================

-- 清理所有现有的RLS策略，避免冲突
DO $$
DECLARE
    policy_record RECORD;
BEGIN
    RAISE NOTICE '🧹 清理现有RLS策略...';

    FOR policy_record IN
        SELECT schemaname, tablename, policyname
        FROM pg_policies
        WHERE schemaname = 'public'
    LOOP
        EXECUTE 'DROP POLICY IF EXISTS "' || policy_record.policyname || '" ON ' ||
                quote_ident(policy_record.schemaname) || '.' || quote_ident(policy_record.tablename);
        RAISE NOTICE '   ✓ 删除策略: %.%', policy_record.tablename, policy_record.policyname;
    END LOOP;
END $$;

-- 为个人使用项目配置合适的RLS策略
-- 启用RLS但允许匿名用户访问（适合个人使用）

DO $$
DECLARE
    table_record RECORD;
    table_names TEXT[] := ARRAY[
        'project_groups', 'projects', 'tasks', 'subtasks',
        'subtask_dependencies', 'tags', 'project_tags',
        'task_tags', 'time_entries', 'attachments', 'notebooks'
    ];
    table_name TEXT;
BEGIN
    RAISE NOTICE '========================================';
    RAISE NOTICE '🔧 配置生产环境数据访问策略...';
    RAISE NOTICE '========================================';

    FOREACH table_name IN ARRAY table_names
    LOOP
        -- 检查表是否存在
        IF EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = 'public' AND information_schema.tables.table_name = table_name
        ) THEN
            -- 启用RLS
            EXECUTE 'ALTER TABLE ' || quote_ident(table_name) || ' ENABLE ROW LEVEL SECURITY';

            -- 创建允许所有操作的策略（适合个人使用的项目）
            EXECUTE 'CREATE POLICY "allow_all_access" ON ' || quote_ident(table_name) ||
                   ' FOR ALL USING (true) WITH CHECK (true)';

            RAISE NOTICE '   ✓ 配置表: %', table_name;
        ELSE
            RAISE NOTICE '   ⚠ 跳过不存在的表: %', table_name;
        END IF;
    END LOOP;

    RAISE NOTICE '========================================';
    RAISE NOTICE '✅ 生产环境访问配置完成！';
    RAISE NOTICE '✅ 匿名用户现在可以正常访问数据';
    RAISE NOTICE '========================================';
END $$;

-- 验证配置结果
DO $$
DECLARE
    rls_tables INTEGER;
    policies_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO rls_tables
    FROM pg_tables t
    JOIN pg_class c ON c.relname = t.tablename
    WHERE t.schemaname = 'public'
    AND c.relrowsecurity = true;

    SELECT COUNT(*) INTO policies_count
    FROM pg_policies
    WHERE schemaname = 'public';

    RAISE NOTICE '📊 配置验证:';
    RAISE NOTICE '   • RLS启用的表: %', rls_tables;
    RAISE NOTICE '   • 活跃策略数量: %', policies_count;
END $$;