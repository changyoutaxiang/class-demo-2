-- ============================================================================
-- 修复 users 表的 auth_user_id 字段
-- 问题: auth_user_id 是 NULL,导致 RLS 策略失败
-- 解决: 将 id 复制到 auth_user_id (因为 users.id == auth.users.id)
-- ============================================================================

-- 修复所有用户的 auth_user_id
UPDATE users
SET auth_user_id = id
WHERE auth_user_id IS NULL;

-- 验证结果
SELECT
  id,
  auth_user_id,
  CASE
    WHEN id = auth_user_id THEN '✓ 匹配'
    WHEN auth_user_id IS NULL THEN '✗ NULL'
    ELSE '✗ 不匹配'
  END as status,
  email,
  name
FROM users
ORDER BY created_at;
