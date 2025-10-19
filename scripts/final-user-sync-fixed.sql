-- ============================================================================
-- 最终用户同步脚本(修复版)
-- 策略: 删除备用用户,创建 auth.users 对应的真实用户记录
-- ============================================================================

-- 第一步: 检查当前状态
SELECT
  'Step 1: 当前 public.users' as step,
  id::text as user_id,
  email,
  name,
  created_at
FROM users
ORDER BY created_at;

-- 第二步: 检查 auth.users 状态
SELECT
  'Step 2: auth.users 状态' as step,
  au.id::text as user_id,
  au.email,
  au.raw_user_meta_data->>'name' as name,
  CASE
    WHEN EXISTS (SELECT 1 FROM public.users WHERE id = au.id) THEN '✓ ID已存在'
    WHEN EXISTS (SELECT 1 FROM public.users WHERE email = au.email) THEN '⚠ 邮箱冲突'
    ELSE '✗ 需要创建'
  END as status
FROM auth.users au
ORDER BY au.created_at;

-- 第三步: 删除备用用户的项目成员记录
-- 使用显式的 UUID 值而不是 LIKE 操作
DELETE FROM project_members
WHERE user_id IN (
  '00000000-0000-0000-0000-000000000001'::uuid,
  '00000000-0000-0000-0000-000000000002'::uuid
);

-- 第四步: 删除备用用户
DELETE FROM users
WHERE id IN (
  '00000000-0000-0000-0000-000000000001'::uuid,
  '00000000-0000-0000-0000-000000000002'::uuid
);

-- 第五步: 验证删除结果
SELECT
  'Step 3: 删除备用用户后的状态' as step,
  COUNT(*) as remaining_users
FROM users;

-- 第六步: 创建 auth.users 对应的 public.users 记录
-- 使用 auth.users 的真实 ID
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
  COALESCE(
    au.raw_user_meta_data->>'name',
    split_part(au.email, '@', 1)
  ) as name,
  'admin' as role,
  'active' as status,
  au.created_at,
  NOW() as updated_at
FROM auth.users au
WHERE NOT EXISTS (
  SELECT 1 FROM public.users WHERE id = au.id
);

-- 第七步: 验证用户创建结果
SELECT
  'Step 4: 创建后的 public.users' as step,
  id::text as user_id,
  email,
  name,
  created_at
FROM users
ORDER BY created_at;

-- 第八步: 检查有多少项目需要添加成员记录
SELECT
  'Step 5: 需要添加成员的项目数' as step,
  COUNT(*) as project_count
FROM projects p
WHERE created_by IN (SELECT id FROM users)
  AND NOT EXISTS (
    SELECT 1 FROM project_members pm
    WHERE pm.project_id = p.id AND pm.user_id = p.created_by
  );

-- 第九步: 为所有项目添加创建者作为成员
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
WHERE p.created_by IN (SELECT id FROM users)
  AND NOT EXISTS (
    SELECT 1 FROM project_members pm
    WHERE pm.project_id = p.id AND pm.user_id = p.created_by
  );

-- 第十步: 最终验证统计
SELECT
  metric,
  count
FROM (
  SELECT '1. public.users 用户数' as metric, COUNT(*)::text as count FROM users

  UNION ALL
  SELECT '2. auth.users 用户数', COUNT(*)::text FROM auth.users

  UNION ALL
  SELECT '3. 所有项目总数', COUNT(*)::text FROM projects

  UNION ALL
  SELECT '4. created_by 有效的项目数', COUNT(*)::text
  FROM projects WHERE created_by IN (SELECT id FROM users)

  UNION ALL
  SELECT '5. created_by 无效的项目数', COUNT(*)::text
  FROM projects WHERE created_by NOT IN (SELECT id FROM users)

  UNION ALL
  SELECT '6. 有成员记录的项目数', COUNT(DISTINCT project_id)::text
  FROM project_members

  UNION ALL
  SELECT '7. 创建者是成员的项目数', COUNT(*)::text
  FROM projects p
  WHERE EXISTS (
    SELECT 1 FROM project_members pm
    WHERE pm.project_id = p.id AND pm.user_id = p.created_by
  )
) stats
ORDER BY metric;

-- 第十一步: 显示前10个项目的状态
SELECT
  'Step 6: 项目状态详情' as step,
  p.id::text as project_id,
  p.name as project_name,
  p.created_by::text as creator_id,
  u.name as creator_name,
  u.email as creator_email,
  CASE
    WHEN EXISTS (
      SELECT 1 FROM project_members pm
      WHERE pm.project_id = p.id AND pm.user_id = p.created_by
    ) THEN '✓ 创建者是成员'
    ELSE '✗ 创建者不是成员'
  END as member_status
FROM projects p
LEFT JOIN users u ON p.created_by = u.id
ORDER BY p.created_at DESC
LIMIT 10;

-- 第十二步: 显示问题项目(如果有)
SELECT
  'Step 7: 问题项目(created_by不在users表)' as step,
  p.id::text as project_id,
  p.name,
  p.created_by::text as invalid_creator_id,
  p.created_at
FROM projects p
WHERE p.created_by NOT IN (SELECT id FROM users)
ORDER BY p.created_at DESC
LIMIT 5;
