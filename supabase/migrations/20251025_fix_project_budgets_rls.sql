-- =====================================================
-- 修复 project_budgets 表的 RLS 策略
-- =====================================================
-- 创建日期: 2025-10-25
-- 目的: 修复过于宽松的 RLS 策略，加强数据安全性
-- 问题: 旧策略允许任何用户访问所有项目的预算记录
-- 解决: 创建基于项目所有权的细粒度 RLS 策略
-- =====================================================

-- 删除过于宽松的旧策略
DROP POLICY IF EXISTS "project_budgets_policy" ON project_budgets;

-- =====================================================
-- 创建安全的 RLS 策略（通过 projects 表关联验证权限）
-- =====================================================

-- SELECT 策略：用户可以查看自己项目的预算
CREATE POLICY "project_budgets_select_policy" ON project_budgets
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM projects
            WHERE projects.id = project_budgets.project_id
            AND (projects.user_id = auth.uid() OR projects.created_by = auth.uid())
        )
    );

-- INSERT 策略：用户只能为自己的项目创建预算
CREATE POLICY "project_budgets_insert_policy" ON project_budgets
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM projects
            WHERE projects.id = project_budgets.project_id
            AND (projects.user_id = auth.uid() OR projects.created_by = auth.uid())
        )
    );

-- UPDATE 策略：用户只能更新自己项目的预算
CREATE POLICY "project_budgets_update_policy" ON project_budgets
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM projects
            WHERE projects.id = project_budgets.project_id
            AND (projects.user_id = auth.uid() OR projects.created_by = auth.uid())
        )
    );

-- DELETE 策略：用户只能删除自己项目的预算
CREATE POLICY "project_budgets_delete_policy" ON project_budgets
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM projects
            WHERE projects.id = project_budgets.project_id
            AND (projects.user_id = auth.uid() OR projects.created_by = auth.uid())
        )
    );

-- =====================================================
-- 验证策略创建
-- =====================================================
DO $$
DECLARE
    policy_count INTEGER;
BEGIN
    SELECT COUNT(*)
    INTO policy_count
    FROM pg_policies
    WHERE tablename = 'project_budgets'
    AND schemaname = 'public';

    RAISE NOTICE '✅ project_budgets 表共创建 % 个 RLS 策略', policy_count;

    IF policy_count = 4 THEN
        RAISE NOTICE '✅ RLS 策略配置正确！';
    ELSE
        RAISE WARNING '⚠️  预期 4 个策略，实际 % 个，请检查配置', policy_count;
    END IF;
END $$;

-- =====================================================
-- 刷新 PostgREST schema 缓存
-- =====================================================
NOTIFY pgrst, 'reload schema';
