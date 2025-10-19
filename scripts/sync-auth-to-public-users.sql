-- ============================================================================
-- 同步 auth.users 到 public.users 表
-- 目的: 将当前登录用户从 auth.users 同步到 public.users
-- ============================================================================

-- 第一步: 检查 auth.users 中的用户
SELECT
  id,
  email,
  raw_user_meta_data->>'name' as name,
  created_at
FROM auth.users
WHERE id = 'c95e3dcf-bec0-4d56-a9e0-11e2bc17b482';

-- 第二步: 将该用户插入到 public.users 表
INSERT INTO public.users (
  id,
  email,
  name,
  avatar,
  created_at,
  updated_at
)
SELECT
  id,
  email,
  COALESCE(raw_user_meta_data->>'name', email) as name,
  raw_user_meta_data->>'avatar_url' as avatar,
  created_at,
  NOW() as updated_at
FROM auth.users
WHERE id = 'c95e3dcf-bec0-4d56-a9e0-11e2bc17b482'
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  name = EXCLUDED.name,
  avatar = EXCLUDED.avatar,
  updated_at = NOW();

-- 第三步: 验证插入结果
SELECT
  id,
  email,
  name,
  created_at
FROM public.users
WHERE id = 'c95e3dcf-bec0-4d56-a9e0-11e2bc17b482';

-- 第四步: 将该用户添加为所有其创建项目的成员
INSERT INTO project_members (
  project_id,
  user_id,
  role,
  joined_at,
  created_at,
  updated_at
)
SELECT
  p.id as project_id,
  'c95e3dcf-bec0-4d56-a9e0-11e2bc17b482' as user_id,
  'owner' as role,
  p.created_at as joined_at,
  NOW() as created_at,
  NOW() as updated_at
FROM projects p
WHERE p.created_by = 'c95e3dcf-bec0-4d56-a9e0-11e2bc17b482'
  AND NOT EXISTS (
    SELECT 1
    FROM project_members pm
    WHERE pm.project_id = p.id
      AND pm.user_id = 'c95e3dcf-bec0-4d56-a9e0-11e2bc17b482'
  );

-- 第五步: 验证项目成员添加结果
SELECT
  p.id,
  p.name,
  pm.user_id,
  pm.role,
  u.name as user_name,
  u.email as user_email
FROM projects p
JOIN project_members pm ON p.id = pm.project_id
JOIN users u ON pm.user_id = u.id
WHERE p.created_by = 'c95e3dcf-bec0-4d56-a9e0-11e2bc17b482'
ORDER BY p.created_at DESC
LIMIT 10;

-- 第六步: 显示统计信息
SELECT
  'auth.users 中的用户数' as metric,
  COUNT(*) as count
FROM auth.users
UNION ALL
SELECT
  'public.users 中的用户数' as metric,
  COUNT(*) as count
FROM public.users
UNION ALL
SELECT
  '当前用户创建的项目数' as metric,
  COUNT(*) as count
FROM projects
WHERE created_by = 'c95e3dcf-bec0-4d56-a9e0-11e2bc17b482'
UNION ALL
SELECT
  '当前用户作为成员的项目数' as metric,
  COUNT(DISTINCT project_id) as count
FROM project_members
WHERE user_id = 'c95e3dcf-bec0-4d56-a9e0-11e2bc17b482';
