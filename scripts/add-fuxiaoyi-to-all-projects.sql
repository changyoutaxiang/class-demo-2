-- ============================================================================
-- 将 fuxiaoyi 添加到所有项目作为成员
-- ============================================================================

-- 检查 fuxiaoyi 的用户信息
SELECT id, email, name FROM users WHERE email = 'fuxiaoyi@51talk.com';

-- 结果应该是: 510ae260-aefb-4b23-81b6-9b2360c03cb5

-- 将 fuxiaoyi 添加到所有项目 (角色: member)
INSERT INTO project_members (project_id, user_id, role, joined_at, created_at, updated_at)
SELECT
  p.id as project_id,
  '510ae260-aefb-4b23-81b6-9b2360c03cb5'::uuid as user_id,
  'member' as role,
  NOW() as joined_at,
  NOW() as created_at,
  NOW() as updated_at
FROM projects p
WHERE NOT EXISTS (
  SELECT 1 FROM project_members pm
  WHERE pm.project_id = p.id
  AND pm.user_id = '510ae260-aefb-4b23-81b6-9b2360c03cb5'::uuid
);

-- 验证结果
SELECT
  p.name as project_name,
  pm.user_id,
  u.name as user_name,
  pm.role
FROM project_members pm
JOIN projects p ON p.id = pm.project_id
JOIN users u ON u.id = pm.user_id
WHERE pm.user_id = '510ae260-aefb-4b23-81b6-9b2360c03cb5'::uuid
ORDER BY p.created_at DESC
LIMIT 10;
