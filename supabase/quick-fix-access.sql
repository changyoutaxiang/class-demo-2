-- ========================================
-- 快速修复：生产环境数据访问问题
-- 专为解决Vercel部署后数据不显示
-- ========================================

-- 第一步：清理所有现有策略，避免冲突
DO $clear_policies$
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

    RAISE NOTICE '✅ 策略清理完成';
END $clear_policies$;

-- 第二步：为主要表启用RLS并创建开放策略
-- project_groups表
ALTER TABLE project_groups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "allow_all_project_groups" ON project_groups FOR ALL USING (true) WITH CHECK (true);

-- projects表
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "allow_all_projects" ON projects FOR ALL USING (true) WITH CHECK (true);

-- tasks表
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "allow_all_tasks" ON tasks FOR ALL USING (true) WITH CHECK (true);

-- subtasks表（如果存在）
DO $subtasks$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'subtasks' AND table_schema = 'public') THEN
        ALTER TABLE subtasks ENABLE ROW LEVEL SECURITY;
        CREATE POLICY "allow_all_subtasks" ON subtasks FOR ALL USING (true) WITH CHECK (true);
        RAISE NOTICE '✓ 配置subtasks表';
    ELSE
        RAISE NOTICE '⚠ subtasks表不存在，跳过';
    END IF;
END $subtasks$;

-- subtask_dependencies表（如果存在）
DO $dependencies$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'subtask_dependencies' AND table_schema = 'public') THEN
        ALTER TABLE subtask_dependencies ENABLE ROW LEVEL SECURITY;
        CREATE POLICY "allow_all_subtask_dependencies" ON subtask_dependencies FOR ALL USING (true) WITH CHECK (true);
        RAISE NOTICE '✓ 配置subtask_dependencies表';
    ELSE
        RAISE NOTICE '⚠ subtask_dependencies表不存在，跳过';
    END IF;
END $dependencies$;

-- tags表（如果存在）
DO $tags$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'tags' AND table_schema = 'public') THEN
        ALTER TABLE tags ENABLE ROW LEVEL SECURITY;
        CREATE POLICY "allow_all_tags" ON tags FOR ALL USING (true) WITH CHECK (true);
        RAISE NOTICE '✓ 配置tags表';
    ELSE
        RAISE NOTICE '⚠ tags表不存在，跳过';
    END IF;
END $tags$;

-- time_entries表（如果存在）
DO $time_entries$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'time_entries' AND table_schema = 'public') THEN
        ALTER TABLE time_entries ENABLE ROW LEVEL SECURITY;
        CREATE POLICY "allow_all_time_entries" ON time_entries FOR ALL USING (true) WITH CHECK (true);
        RAISE NOTICE '✓ 配置time_entries表';
    ELSE
        RAISE NOTICE '⚠ time_entries表不存在，跳过';
    END IF;
END $time_entries$;

-- attachments表（如果存在）
DO $attachments$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'attachments' AND table_schema = 'public') THEN
        ALTER TABLE attachments ENABLE ROW LEVEL SECURITY;
        CREATE POLICY "allow_all_attachments" ON attachments FOR ALL USING (true) WITH CHECK (true);
        RAISE NOTICE '✓ 配置attachments表';
    ELSE
        RAISE NOTICE '⚠ attachments表不存在，跳过';
    END IF;
END $attachments$;

-- notebooks表（如果存在）
DO $notebooks$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'notebooks' AND table_schema = 'public') THEN
        ALTER TABLE notebooks ENABLE ROW LEVEL SECURITY;
        CREATE POLICY "allow_all_notebooks" ON notebooks FOR ALL USING (true) WITH CHECK (true);
        RAISE NOTICE '✓ 配置notebooks表';
    ELSE
        RAISE NOTICE '⚠ notebooks表不存在，跳过';
    END IF;
END $notebooks$;

-- 第三步：验证配置结果
DO $verification$
DECLARE
    rls_tables INTEGER;
    policies_count INTEGER;
    project_groups_count INTEGER;
BEGIN
    -- 统计启用RLS的表
    SELECT COUNT(*) INTO rls_tables
    FROM pg_tables t
    JOIN pg_class c ON c.relname = t.tablename
    WHERE t.schemaname = 'public'
    AND c.relrowsecurity = true;

    -- 统计活跃策略
    SELECT COUNT(*) INTO policies_count
    FROM pg_policies
    WHERE schemaname = 'public';

    -- 统计项目组数据
    SELECT COUNT(*) INTO project_groups_count
    FROM project_groups;

    RAISE NOTICE '========================================';
    RAISE NOTICE '🎉 生产环境访问修复完成！';
    RAISE NOTICE '========================================';
    RAISE NOTICE '📊 配置结果:';
    RAISE NOTICE '   • 启用RLS的表: %', rls_tables;
    RAISE NOTICE '   • 活跃策略数量: %', policies_count;
    RAISE NOTICE '   • 项目组数据: %', project_groups_count;
    RAISE NOTICE '========================================';
    RAISE NOTICE '✅ 匿名用户现在可以访问所有数据！';
    RAISE NOTICE '✅ 适用于个人使用的项目管理系统！';
    RAISE NOTICE '========================================';
END $verification$;