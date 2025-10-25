-- ============================================================================
-- 添加超级管理员用户（王东、傅肖忆）
-- 创建时间: 2025-10-25
-- 用途: 为已登录的超级用户创建 users 表记录，以便被分配为项目/任务负责人
-- ============================================================================

-- 说明：
-- 1. 这两位用户需要登录系统，所以他们的记录应该已经存在于 auth.users 表中
-- 2. 本脚本将在 users 表中创建对应的记录，并通过 auth_user_id 关联到 auth.users
-- 3. 如果 auth.users 中还没有这些用户，需要先通过前端注册或 Supabase Dashboard 创建

-- ============================================================================
-- 方案 A: 如果 auth.users 中已有这些用户（推荐）
-- ============================================================================

-- 步骤 1: 查询 auth.users 中是否存在这些用户
SELECT
  'auth.users 中的用户' AS info,
  id AS auth_user_id,
  email,
  raw_user_meta_data->>'name' AS name,
  created_at
FROM auth.users
WHERE email IN ('wangdong@51talk.com', 'fuxiaoyi@51talk.com');

-- 步骤 2: 如果上面的查询有结果，使用下面的语句插入到 users 表
-- 注意：需要手动替换 AUTH_USER_ID_1 和 AUTH_USER_ID_2 为实际的 UUID

-- INSERT INTO users (id, auth_user_id, name, email, role, status, department, position, created_at, updated_at)
-- VALUES
--   -- 王东 - 超级管理员
--   (
--     'b0000000-0000-0000-0000-000000000001'::uuid,
--     'AUTH_USER_ID_1'::uuid,  -- 替换为 auth.users 中的实际 UUID
--     '王东',
--     'wangdong@51talk.com',
--     'admin',
--     'active',
--     '技术部',
--     '项目负责人',
--     NOW(),
--     NOW()
--   ),
--   -- 傅肖忆 - 超级管理员
--   (
--     'b0000000-0000-0000-0000-000000000002'::uuid,
--     'AUTH_USER_ID_2'::uuid,  -- 替换为 auth.users 中的实际 UUID
--     '傅肖忆',
--     'fuxiaoyi@51talk.com',
--     'admin',
--     'active',
--     '技术部',
--     '项目负责人',
--     NOW(),
--     NOW()
--   )
-- ON CONFLICT (email) DO UPDATE SET
--   auth_user_id = EXCLUDED.auth_user_id,
--   name = EXCLUDED.name,
--   role = EXCLUDED.role,
--   status = EXCLUDED.status,
--   updated_at = NOW();

-- ============================================================================
-- 方案 B: 如果 auth.users 中没有这些用户（自动关联）
-- ============================================================================

-- 使用子查询自动查找 auth_user_id（推荐使用这个方案）
INSERT INTO users (id, auth_user_id, name, email, role, status, department, position, created_at, updated_at)
SELECT
  gen_random_uuid(),
  au.id AS auth_user_id,
  user_data.name,
  user_data.email,
  user_data.role,
  user_data.status,
  user_data.department,
  user_data.position,
  NOW(),
  NOW()
FROM (
  VALUES
    ('王东', 'wangdong@51talk.com', 'admin', 'active', '技术部', '项目负责人'),
    ('傅肖忆', 'fuxiaoyi@51talk.com', 'admin', 'active', '技术部', '项目负责人')
) AS user_data(name, email, role, status, department, position)
LEFT JOIN auth.users au ON au.email = user_data.email
ON CONFLICT (email) DO UPDATE SET
  auth_user_id = EXCLUDED.auth_user_id,
  name = EXCLUDED.name,
  role = EXCLUDED.role,
  status = EXCLUDED.status,
  department = EXCLUDED.department,
  position = EXCLUDED.position,
  updated_at = NOW();

-- ============================================================================
-- 方案 C: 如果 auth.users 中没有任何记录（创建虚拟用户）
-- ============================================================================

-- 如果这两位用户还没有在 auth.users 中注册，可以先创建虚拟用户
-- 后续他们注册后，再更新 auth_user_id 字段

-- INSERT INTO users (id, auth_user_id, name, email, role, status, department, position, created_at, updated_at)
-- VALUES
--   -- 王东 - 超级管理员（虚拟用户）
--   (
--     'b0000000-0000-0000-0000-000000000001'::uuid,
--     NULL,  -- 暂时为 NULL，等待关联
--     '王东',
--     'wangdong@51talk.com',
--     'admin',
--     'active',
--     '技术部',
--     '项目负责人',
--     NOW(),
--     NOW()
--   ),
--   -- 傅肖忆 - 超级管理员（虚拟用户）
--   (
--     'b0000000-0000-0000-0000-000000000002'::uuid,
--     NULL,  -- 暂时为 NULL，等待关联
--     '傅肖忆',
--     'fuxiaoyi@51talk.com',
--     'admin',
--     'active',
--     '技术部',
--     '项目负责人',
--     NOW(),
--     NOW()
--   )
-- ON CONFLICT (email) DO NOTHING;

-- ============================================================================
-- 验证插入结果
-- ============================================================================

-- 查看插入的管理员用户
SELECT
  '✅ 管理员用户添加完成' AS status,
  id,
  name,
  email,
  role,
  status,
  CASE
    WHEN auth_user_id IS NOT NULL THEN '✅ 已关联登录账号'
    ELSE '⚠️  未关联登录账号（虚拟用户）'
  END AS auth_status,
  created_at
FROM users
WHERE email IN ('wangdong@51talk.com', 'fuxiaoyi@51talk.com')
ORDER BY name;

-- 统计所有用户
SELECT
  '📊 用户统计' AS info,
  COUNT(*) FILTER (WHERE role = 'admin') as admin_count,
  COUNT(*) FILTER (WHERE role = 'member') as member_count,
  COUNT(*) FILTER (WHERE auth_user_id IS NOT NULL) as login_users,
  COUNT(*) FILTER (WHERE auth_user_id IS NULL) as virtual_users,
  COUNT(*) as total_users
FROM users;
