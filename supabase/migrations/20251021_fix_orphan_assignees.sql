-- ============================================================================
-- 修复孤立的任务负责人 - 将不在项目成员中的负责人添加为成员
-- 日期: 2025-10-21
-- 目的: 确保所有任务的 assigned_to 用户都是对应项目的成员
-- 执行时机: 在 20251021_migrate_owner_to_assigned_to.sql 之后
-- ============================================================================

-- 步骤1: 识别所有孤立的任务负责人
WITH orphan_assignees AS (
  SELECT DISTINCT
    t.project_id,
    t.assigned_to AS user_id,
    p.name AS project_name,
    u.email,
    u.raw_user_meta_data->>'full_name' AS full_name
  FROM tasks t
  JOIN projects p ON t.project_id = p.id
  JOIN auth.users u ON t.assigned_to = u.id
  LEFT JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = t.assigned_to
  WHERE t.assigned_to IS NOT NULL
    AND pm.id IS NULL  -- 负责人不在项目成员中
)
-- 步骤2: 自动将这些用户添加为项目成员(角色为 member)
INSERT INTO project_members (
  project_id,
  user_id,
  role,
  joined_at,
  created_at,
  updated_at
)
SELECT
  project_id,
  user_id,
  'member' AS role,  -- 默认角色为普通成员
  NOW() AS joined_at,
  NOW() AS created_at,
  NOW() AS updated_at
FROM orphan_assignees
ON CONFLICT (project_id, user_id) DO NOTHING;  -- 避免重复插入

-- 步骤3: 输出修复统计
DO $$
DECLARE
  fixed_count INTEGER;
BEGIN
  GET DIAGNOSTICS fixed_count = ROW_COUNT;
  RAISE NOTICE '=== 孤立任务负责人修复统计 ===';
  RAISE NOTICE '已将 % 个用户添加为对应项目的成员', fixed_count;

  IF fixed_count > 0 THEN
    RAISE NOTICE '提示: 这些用户已被自动添加为项目成员(role=member)';
    RAISE NOTICE '如需调整角色权限,请手动修改 project_members 表';
  END IF;
END $$;

-- 步骤4: 验证修复结果
-- 再次检查是否还有孤立的任务负责人
SELECT
  t.id,
  t.name AS task_name,
  t.assigned_to,
  p.name AS project_name,
  u.email AS assignee_email,
  pm.role AS member_role
FROM tasks t
JOIN projects p ON t.project_id = p.id
JOIN auth.users u ON t.assigned_to = u.id
LEFT JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = t.assigned_to
WHERE t.assigned_to IS NOT NULL
ORDER BY
  CASE WHEN pm.id IS NULL THEN 0 ELSE 1 END,  -- 孤立的排在前面
  t.created_at DESC;

-- 如果上面的查询中 member_role 为 NULL,说明还有孤立的任务负责人
-- 这种情况应该不会发生,如果发生了请检查数据完整性

-- 步骤5: 显示修复后的项目成员统计
SELECT
  p.id,
  p.name AS project_name,
  COUNT(pm.id) AS member_count,
  COUNT(CASE WHEN pm.role = 'owner' THEN 1 END) AS owner_count,
  COUNT(CASE WHEN pm.role = 'admin' THEN 1 END) AS admin_count,
  COUNT(CASE WHEN pm.role = 'member' THEN 1 END) AS member_count_detail,
  COUNT(CASE WHEN pm.role = 'viewer' THEN 1 END) AS viewer_count
FROM projects p
LEFT JOIN project_members pm ON p.id = pm.project_id
GROUP BY p.id, p.name
HAVING COUNT(CASE WHEN pm.role = 'owner' THEN 1 END) != 1  -- 找出没有恰好1个owner的项目
ORDER BY owner_count, p.created_at DESC;

-- 如果上面的查询返回结果,说明有项目的 owner 数量不是1
-- 这需要手动修复
