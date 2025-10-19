-- ============================================================================
-- 最终解决方案:在生产数据库中创建缺失的用户记录
-- 策略: 直接在 public.users 表中创建 auth.users 对应的用户
-- ============================================================================

-- 第一步: 检查当前 public.users 表的用户
SELECT
  'public.users 当前用户列表' as description,
  id,
  email,
  name,
  created_at
FROM users
ORDER BY created_at;

-- 第二步: 检查哪些 auth.users 用户缺失
-- 注意: 这个查询需要在 Supabase Dashboard 手动执行,因为它需要访问 auth schema
SELECT
  'auth.users 中的用户(需要同步)' as description,
  au.id,
  au.email,
  au.raw_user_meta_data->>'name' as name,
  CASE
    WHEN EXISTS (SELECT 1 FROM public.users WHERE id = au.id) THEN '✓ 已存在'
    WHEN EXISTS (SELECT 1 FROM public.users WHERE email = au.email) THEN '⚠ 邮箱冲突'
    ELSE '✗ 需要创建'
  END as status
FROM auth.users au
ORDER BY au.created_at;

-- 第三步: 为 auth.users 中的两个用户创建 public.users 记录
-- 使用 auth.users 的 ID 作为 public.users 的 ID

-- 3.1 创建/更新第一个用户(wangdong@51talk.com)
INSERT INTO public.users (
  id,
  email,
  name,
  role,
  status,
  created_at,
  updated_at
)
SELECT
  au.id,
  au.email,
  COALESCE(au.raw_user_meta_data->>'name', '王东') as name,
  'admin' as role,
  'active' as status,
  au.created_at,
  NOW() as updated_at
FROM auth.users au
WHERE au.email = 'wangdong@51talk.com'
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  name = EXCLUDED.name,
  updated_at = NOW()
ON CONFLICT (email) DO UPDATE SET
  name = EXCLUDED.name,
  updated_at = NOW();

-- 3.2 创建/更新第二个用户(fuxiaoyi@51talk.com)
INSERT INTO public.users (
  id,
  email,
  name,
  role,
  status,
  created_at,
  updated_at
)
SELECT
  au.id,
  au.email,
  COALESCE(au.raw_user_meta_data->>'name', '傅肖忆') as name,
  'admin' as role,
  'active' as status,
  au.created_at,
  NOW() as updated_at
FROM auth.users au
WHERE au.email = 'fuxiaoyi@51talk.com'
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  name = EXCLUDED.name,
  updated_at = NOW()
ON CONFLICT (email) DO UPDATE SET
  name = EXCLUDED.name,
  updated_at = NOW();

-- 第四步: 验证用户创建结果
SELECT
  'public.users 更新后的用户列表' as description,
  id,
  email,
  name,
  auth_user_id,
  created_at
FROM users
ORDER BY created_at;

-- 第五步: 将所有项目的 created_by 更新为对应的 auth.users ID
-- 这样 projects.created_by 就能关联到正确的 public.users 记录了

-- 更新策略:
-- - 如果 created_by 是老的备用用户ID,不改变(因为它们已经有正确的成员记录)
-- - 如果 created_by 是 auth.users ID,保持不变(因为我们已经在 public.users 中创建了对应记录)

-- 检查是否有 created_by 不在 public.users 中的项目
SELECT
  '需要修复的项目数' as metric,
  COUNT(*) as count
FROM projects
WHERE created_by NOT IN (SELECT id FROM users);

-- 第六步: 为所有项目添加成员记录(如果还没有)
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
  p.created_by as user_id,
  'owner' as role,
  p.created_at as joined_at,
  NOW() as created_at,
  NOW() as updated_at
FROM projects p
WHERE p.created_by IN (SELECT id FROM users)  -- 只为有效的 created_by 添加
  AND NOT EXISTS (
    SELECT 1
    FROM project_members pm
    WHERE pm.project_id = p.id
      AND pm.user_id = p.created_by
  );

-- 第七步: 显示最终统计
SELECT
  metric,
  count
FROM (
  SELECT
    '1. public.users 总数' as metric,
    COUNT(*)::text as count
  FROM users

  UNION ALL

  SELECT
    '2. auth.users 总数' as metric,
    COUNT(*)::text as count
  FROM auth.users

  UNION ALL

  SELECT
    '3. 所有项目数' as metric,
    COUNT(*)::text as count
  FROM projects

  UNION ALL

  SELECT
    '4. 创建者在 public.users 的项目数' as metric,
    COUNT(*)::text as count
  FROM projects
  WHERE created_by IN (SELECT id FROM users)

  UNION ALL

  SELECT
    '5. 有成员记录的项目数' as metric,
    COUNT(DISTINCT project_id)::text as count
  FROM project_members

  UNION ALL

  SELECT
    '6. 创建者是成员的项目数' as metric,
    COUNT(*)::text as count
  FROM projects p
  WHERE EXISTS (
    SELECT 1
    FROM project_members pm
    WHERE pm.project_id = p.id
      AND pm.user_id = p.created_by
  )
) stats
ORDER BY metric;

-- 第八步: 显示具体的项目状态(前10个)
SELECT
  p.id,
  p.name,
  p.created_by,
  u.name as creator_name,
  u.email as creator_email,
  CASE
    WHEN EXISTS (
      SELECT 1
      FROM project_members pm
      WHERE pm.project_id = p.id AND pm.user_id = p.created_by
    ) THEN '✓ 是成员'
    ELSE '✗ 不是成员'
  END as member_status
FROM projects p
LEFT JOIN users u ON p.created_by = u.id
ORDER BY p.created_at DESC
LIMIT 10;
