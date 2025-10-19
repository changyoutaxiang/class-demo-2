-- ============================================================================
-- 生产环境项目成员修复脚本
-- 目的: 诊断并修复缺失的 project_members 记录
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
  (SELECT email FROM auth.users WHERE id = p.created_by) as creator_email
FROM projects p
WHERE NOT EXISTS (
  SELECT 1
  FROM project_members pm
  WHERE pm.project_id = p.id
)
ORDER BY p.created_at DESC
LIMIT 10;

-- 第二步: 执行修复
-- 为所有项目的创建者添加 owner 成员记录(如果不存在)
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
  -- 确保创建者用户存在于 auth.users 表中
  SELECT 1 FROM auth.users WHERE id = p.created_by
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
  (SELECT COUNT(*) FROM projects) as "总项目数"
FROM project_members pm;
