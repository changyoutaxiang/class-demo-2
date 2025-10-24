-- =====================================================
-- 清理 project_budgets 表的不安全旧策略
-- =====================================================
-- 创建日期: 2025-10-25
-- 目的: 删除允许所有用户访问的不安全策略
-- 问题: 存在多个过于宽松的旧策略，绕过了安全策略
-- 解决: 删除所有不安全的旧策略
-- =====================================================

-- 显示删除前的策略列表
DO $$
DECLARE
    policy_record RECORD;
BEGIN
    RAISE NOTICE '📋 删除前的策略列表:';
    FOR policy_record IN
        SELECT policyname, cmd
        FROM pg_policies
        WHERE tablename = 'project_budgets'
          AND schemaname = 'public'
        ORDER BY policyname
    LOOP
        RAISE NOTICE '  - %: %', policy_record.policyname, policy_record.cmd;
    END LOOP;
END $$;

-- =====================================================
-- 删除不安全的旧策略
-- =====================================================

DROP POLICY IF EXISTS "Enable delete for all users" ON project_budgets;
DROP POLICY IF EXISTS "Enable insert for all users" ON project_budgets;
DROP POLICY IF EXISTS "Enable read access for all users" ON project_budgets;
DROP POLICY IF EXISTS "Enable update for all users" ON project_budgets;
DROP POLICY IF EXISTS "allow_all_operations" ON project_budgets;

-- 显示删除结果
DO $$
BEGIN
    RAISE NOTICE '✅ 已删除 5 个不安全的旧策略:';
    RAISE NOTICE '  - Enable delete for all users';
    RAISE NOTICE '  - Enable insert for all users';
    RAISE NOTICE '  - Enable read access for all users';
    RAISE NOTICE '  - Enable update for all users';
    RAISE NOTICE '  - allow_all_operations';
END $$;

-- =====================================================
-- 验证清理结果
-- =====================================================
DO $$
DECLARE
    policy_count INTEGER;
    policy_record RECORD;
BEGIN
    SELECT COUNT(*)
    INTO policy_count
    FROM pg_policies
    WHERE tablename = 'project_budgets'
      AND schemaname = 'public';

    RAISE NOTICE '';
    RAISE NOTICE '📊 清理后统计:';
    RAISE NOTICE '  - 剩余策略数量: %', policy_count;

    IF policy_count = 4 THEN
        RAISE NOTICE '✅ 策略清理成功！现在只保留 4 个安全策略';

        RAISE NOTICE '';
        RAISE NOTICE '📋 当前策略列表:';
        FOR policy_record IN
            SELECT policyname, cmd
            FROM pg_policies
            WHERE tablename = 'project_budgets'
              AND schemaname = 'public'
            ORDER BY policyname
        LOOP
            RAISE NOTICE '  - %: %', policy_record.policyname, policy_record.cmd;
        END LOOP;
    ELSE
        RAISE WARNING '⚠️  预期 4 个策略，实际 % 个，可能还有其他策略需要清理', policy_count;

        RAISE NOTICE '';
        RAISE NOTICE '📋 剩余策略列表:';
        FOR policy_record IN
            SELECT policyname, cmd
            FROM pg_policies
            WHERE tablename = 'project_budgets'
              AND schemaname = 'public'
            ORDER BY policyname
        LOOP
            RAISE NOTICE '  - %: %', policy_record.policyname, policy_record.cmd;
        END LOOP;
    END IF;
END $$;

-- =====================================================
-- 刷新 PostgREST schema 缓存
-- =====================================================
NOTIFY pgrst, 'reload schema';
