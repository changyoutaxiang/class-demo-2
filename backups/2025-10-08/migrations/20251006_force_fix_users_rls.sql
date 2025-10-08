-- ============================================================================
-- 强制修复 users 表 RLS 策略的无限递归问题
-- 创建时间: 2025-10-06
-- 问题: 现有策略在查询 users 表时又引用 users 表,导致无限递归
-- 解决方案: 强制删除所有策略,创建简单的新策略
-- ============================================================================

-- 显示修复前的策略状态
DO $$
BEGIN
  RAISE NOTICE '=== 修复前的策略列表 ===';
END $$;

SELECT policyname, cmd
FROM pg_policies
WHERE tablename = 'users';

-- 强制删除所有可能存在的 users 表 RLS 策略
-- 使用 CASCADE 确保彻底删除
DROP POLICY IF EXISTS "view_active_users_and_self" ON users CASCADE;
DROP POLICY IF EXISTS "users_update_self" ON users CASCADE;
DROP POLICY IF EXISTS "admin_insert_users" ON users CASCADE;
DROP POLICY IF EXISTS "admin_update_users" ON users CASCADE;
DROP POLICY IF EXISTS "admin_delete_users" ON users CASCADE;
DROP POLICY IF EXISTS "authenticated_users_full_access" ON users CASCADE;
DROP POLICY IF EXISTS "Enable read access for authenticated users" ON users CASCADE;
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON users CASCADE;
DROP POLICY IF EXISTS "Enable update for users based on id" ON users CASCADE;

-- 确认 RLS 已启用
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- 创建新的简化策略：所有已认证用户可以完全访问 users 表
-- 注意：这适用于内部测试系统，如果是生产环境需要更严格的权限控制
CREATE POLICY "authenticated_users_full_access"
  ON users FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- 添加注释
COMMENT ON POLICY "authenticated_users_full_access" ON users IS
'允许所有已认证用户完全访问 users 表 (测试环境简化策略)';

-- 显示修复后的策略状态
DO $$
BEGIN
  RAISE NOTICE '=== 修复后的策略列表 ===';
END $$;

SELECT policyname, cmd
FROM pg_policies
WHERE tablename = 'users';

-- 成功提示
SELECT '✅ RLS 策略修复完成' AS status;
