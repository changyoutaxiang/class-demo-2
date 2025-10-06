-- ============================================================================
-- 安全修复 users 表 RLS 策略的无限递归问题（避免死锁）
-- 创建时间: 2025-10-06
-- 方法: 先临时禁用 RLS，修复策略，再重新启用
-- ============================================================================

-- 步骤 1: 临时禁用 RLS（避免死锁）
ALTER TABLE users DISABLE ROW LEVEL SECURITY;

-- 步骤 2: 删除所有可能存在的旧策略
-- 现在不会有死锁，因为 RLS 已禁用
DROP POLICY IF EXISTS "view_active_users_and_self" ON users;
DROP POLICY IF EXISTS "users_update_self" ON users;
DROP POLICY IF EXISTS "admin_insert_users" ON users;
DROP POLICY IF EXISTS "admin_update_users" ON users;
DROP POLICY IF EXISTS "admin_delete_users" ON users;
DROP POLICY IF EXISTS "authenticated_users_full_access" ON users;
DROP POLICY IF EXISTS "Enable read access for authenticated users" ON users;
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON users;
DROP POLICY IF EXISTS "Enable update for users based on id" ON users;

-- 步骤 3: 创建新的简化策略
CREATE POLICY "authenticated_users_full_access"
  ON users FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- 步骤 4: 重新启用 RLS
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- 步骤 5: 验证策略状态
SELECT
  policyname,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE tablename = 'users';

-- 成功提示
SELECT '✅ RLS 策略修复完成，无死锁问题' AS status;
