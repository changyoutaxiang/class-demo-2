-- ============================================================================
-- 修复项目创建者ID不匹配问题
-- 策略: 将 projects.created_by 更新为实际存在于 public.users 的用户ID
-- ============================================================================

-- 第一步: 诊断问题范围
SELECT
  '问题项目数量' as metric,
  COUNT(*) as count
FROM projects
WHERE created_by NOT IN (SELECT id FROM users);

-- 显示问题项目列表(前10个)
SELECT
  id,
  name,
  created_by as old_creator_id,
  created_at
FROM projects
WHERE created_by NOT IN (SELECT id FROM users)
ORDER BY created_at DESC
LIMIT 10;

-- 第二步: 更新策略说明
SELECT
  '将使用的新创建者ID' as description,
  '00000000-0000-0000-0000-000000000001' as new_creator_id,
  name as creator_name,
  email as creator_email
FROM users
WHERE id = '00000000-0000-0000-0000-000000000001';

-- 第三步: 更新 projects.created_by
UPDATE projects
SET created_by = '00000000-0000-0000-0000-000000000001'
WHERE created_by = 'c95e3dcf-bec0-4d56-a9e0-11e2bc17b482';

-- 第四步: 验证更新结果
SELECT
  '更新后剩余的问题项目数' as metric,
  COUNT(*) as count
FROM projects
WHERE created_by NOT IN (SELECT id FROM users);

-- 第五步: 确认所有项目都有对应的成员记录
-- 如果项目的创建者(现在是00000000-0000-0000-0000-000000000001)还不是成员,添加之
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
WHERE NOT EXISTS (
  SELECT 1
  FROM project_members pm
  WHERE pm.project_id = p.id
    AND pm.user_id = p.created_by
)
AND p.created_by IN (SELECT id FROM users);

-- 第六步: 显示最终统计
SELECT
  '所有项目数' as metric,
  COUNT(*) as count
FROM projects
UNION ALL
SELECT
  '有成员记录的项目数' as metric,
  COUNT(DISTINCT project_id) as count
FROM project_members
UNION ALL
SELECT
  '创建者ID正确的项目数' as metric,
  COUNT(*) as count
FROM projects
WHERE created_by IN (SELECT id FROM users)
UNION ALL
SELECT
  '创建者是项目成员的项目数' as metric,
  COUNT(*) as count
FROM projects p
WHERE EXISTS (
  SELECT 1
  FROM project_members pm
  WHERE pm.project_id = p.id
    AND pm.user_id = p.created_by
);

-- 第七步: 验证具体项目(显示前10个)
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
JOIN users u ON p.created_by = u.id
ORDER BY p.created_at DESC
LIMIT 10;
