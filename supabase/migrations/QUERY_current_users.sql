-- ============================================================================
-- 查询当前系统中的所有用户
-- 用途：确认数据库中已有哪些用户
-- ============================================================================

-- 1. 查询 auth.users 表（登录用户）
SELECT
  'auth.users' as table_name,
  id,
  email,
  raw_user_meta_data->>'name' as name,
  created_at
FROM auth.users
ORDER BY created_at DESC;

-- 2. 查询 users 表（扩展用户信息）
SELECT
  'users' as table_name,
  id,
  name,
  email,
  department,
  position,
  role,
  status,
  created_at
FROM users
ORDER BY created_at DESC;

-- 3. 统计
SELECT
  (SELECT COUNT(*) FROM auth.users) as auth_users_count,
  (SELECT COUNT(*) FROM users) as users_count;
