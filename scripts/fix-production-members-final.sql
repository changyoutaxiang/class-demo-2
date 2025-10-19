-- ============================================================================
-- 生产环境项目成员修复脚本 (最终正确版本)
-- 目的: 诊断并修复缺失的 project_members 记录
-- 特点: 正确检查 public.users 表(而不是 auth.users)
-- 使用方法: 复制此脚本到 Supabase SQL Editor 并执行
-- ============================================================================

-- 第一步: 诊断问题
-- 检查有多少项目缺少成员记录
SELECT
  COUNT(*) as "缺失成员记录的项目数",
  (SELECT COUNT(*) FROM projects) as "总项目数"
FROM projects p
WHERE NOT EXISTS (
  SELECT 1
  FROM project_members pm
  WHERE pm.project_id = p.id
);

-- 查看具体哪些项目缺失成员记录
SELECT
  p.id,
  p.name,
  p.created_by,
  p.created_at,
  CASE
    WHEN EXISTS (SELECT 1 FROM users WHERE id = p.created_by) THEN '✓ 创建者存在于users表'
    WHEN EXISTS (SELECT 1 FROM auth.users WHERE id = p.created_by) THEN '⚠ 创建者仅存在于auth.users(需同步)'
    ELSE '✗ 创建者不存在(将使用备用用户)'
  END as creator_status
FROM projects p
WHERE NOT EXISTS (
  SELECT 1
  FROM project_members pm
  WHERE pm.project_id = p.id
)
ORDER BY p.created_at DESC
LIMIT 10;

-- 第二步: 智能修复 - 分两种情况处理

-- 2.1 处理创建者存在于 public.users 的项目(使用原创建者)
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
AND p.created_by IS NOT NULL
AND EXISTS (
  -- 关键修复: 检查 public.users 表,而不是 auth.users
  SELECT 1 FROM users WHERE id = p.created_by
);

-- 2.2 处理创建者不存在于 public.users 的项目(使用备用用户)
-- 备用用户策略: 使用第一个可用的用户作为 owner
WITH fallback_user AS (
  SELECT id FROM users
  ORDER BY created_at ASC
  LIMIT 1
)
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
  fu.id as user_id,  -- 使用备用用户
  'owner' as role,
  p.created_at as joined_at,
  NOW() as created_at,
  NOW() as updated_at
FROM projects p
CROSS JOIN fallback_user fu
WHERE NOT EXISTS (
  SELECT 1
  FROM project_members pm
  WHERE pm.project_id = p.id
)
AND (
  p.created_by IS NULL
  OR NOT EXISTS (SELECT 1 FROM users WHERE id = p.created_by)
);

-- 第三步: 验证修复结果
SELECT
  COUNT(*) as "修复后仍缺失的项目数"
FROM projects p
WHERE NOT EXISTS (
  SELECT 1
  FROM project_members pm
  WHERE pm.project_id = p.id
);

-- 显示修复统计
SELECT
  '修复完成' as status,
  COUNT(DISTINCT pm.project_id) as "有成员的项目数",
  (SELECT COUNT(*) FROM projects) as "总项目数",
  (
    SELECT COUNT(DISTINCT pm2.project_id)
    FROM project_members pm2
    JOIN projects p2 ON pm2.project_id = p2.id
    WHERE pm2.user_id != p2.created_by OR p2.created_by IS NULL
  ) as "使用备用用户的项目数"
FROM project_members pm;

-- 第四步: 显示使用备用用户的项目列表
SELECT
  p.id,
  p.name,
  p.created_by as original_creator,
  pm.user_id as actual_owner,
  u.name as owner_name,
  u.email as owner_email
FROM projects p
JOIN project_members pm ON p.id = pm.project_id AND pm.role = 'owner'
JOIN users u ON pm.user_id = u.id
WHERE pm.user_id != p.created_by OR p.created_by IS NULL
ORDER BY p.created_at DESC;
