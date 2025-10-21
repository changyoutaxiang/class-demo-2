-- ============================================================================
-- 修复重复的项目 owner - 确保每个项目有且仅有1个 owner
-- 日期: 2025-10-21
-- 目的: 解决项目有多个 owner 的问题
-- 执行时机: 在 20251021_fix_orphan_assignees.sql 之后
-- ============================================================================

-- 步骤1: 识别有多个 owner 的项目
WITH duplicate_owners AS (
  SELECT
    p.id AS project_id,
    p.name AS project_name,
    p.created_by,
    COUNT(pm.id) AS owner_count,
    ARRAY_AGG(pm.user_id ORDER BY pm.joined_at) AS owner_user_ids,
    ARRAY_AGG(u.email ORDER BY pm.joined_at) AS owner_emails
  FROM projects p
  JOIN project_members pm ON p.id = pm.project_id AND pm.role = 'owner'
  JOIN auth.users u ON pm.user_id = u.id
  GROUP BY p.id, p.name, p.created_by
  HAVING COUNT(pm.id) > 1
)
SELECT
  project_id,
  project_name,
  owner_count,
  owner_emails,
  created_by
FROM duplicate_owners;

-- 步骤2: 显示详细的 owner 信息
SELECT
  p.id AS project_id,
  p.name AS project_name,
  p.created_by AS project_creator,
  pm.user_id,
  u.email,
  u.raw_user_meta_data->>'full_name' AS full_name,
  pm.joined_at,
  pm.created_at AS member_record_created_at,
  CASE WHEN pm.user_id = p.created_by THEN '✓ 项目创建者' ELSE '' END AS is_creator
FROM projects p
JOIN project_members pm ON p.id = pm.project_id AND pm.role = 'owner'
JOIN auth.users u ON pm.user_id = u.id
WHERE p.id IN (
  SELECT project_id
  FROM project_members
  WHERE role = 'owner'
  GROUP BY project_id
  HAVING COUNT(*) > 1
)
ORDER BY p.id, pm.joined_at;

-- ============================================================================
-- 自动修复策略:
-- 1. 优先保留项目创建者 (created_by) 作为 owner
-- 2. 如果创建者不在 owner 列表中,保留最早加入的 owner
-- 3. 其他 owner 降级为 admin
-- ============================================================================

-- 步骤3: 执行自动修复
WITH duplicate_owner_projects AS (
  SELECT project_id
  FROM project_members
  WHERE role = 'owner'
  GROUP BY project_id
  HAVING COUNT(*) > 1
),
owners_to_keep AS (
  -- 对于每个有多个 owner 的项目,选择要保留的 owner
  SELECT DISTINCT ON (pm.project_id)
    pm.project_id,
    pm.user_id AS keeper_user_id
  FROM project_members pm
  JOIN projects p ON pm.project_id = p.id
  WHERE pm.project_id IN (SELECT project_id FROM duplicate_owner_projects)
    AND pm.role = 'owner'
  ORDER BY
    pm.project_id,
    -- 优先级: 1. 项目创建者, 2. 最早加入的
    CASE WHEN pm.user_id = p.created_by THEN 0 ELSE 1 END,
    pm.joined_at
)
-- 将不是 keeper 的 owner 降级为 admin
UPDATE project_members pm
SET
  role = 'admin',
  updated_at = NOW()
FROM owners_to_keep otk
WHERE pm.project_id = otk.project_id
  AND pm.role = 'owner'
  AND pm.user_id != otk.keeper_user_id;

-- 步骤4: 输出修复统计
DO $$
DECLARE
  downgraded_count INTEGER;
BEGIN
  GET DIAGNOSTICS downgraded_count = ROW_COUNT;
  RAISE NOTICE '=== 重复 owner 修复统计 ===';
  RAISE NOTICE '已将 % 个重复的 owner 降级为 admin', downgraded_count;

  IF downgraded_count > 0 THEN
    RAISE NOTICE '提示: 降级的用户仍然保留 admin 权限,可管理项目';
    RAISE NOTICE '如需恢复为 owner,请手动修改 project_members 表';
  END IF;
END $$;

-- 步骤5: 验证修复结果 - 检查是否还有重复 owner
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
HAVING COUNT(CASE WHEN pm.role = 'owner' THEN 1 END) != 1  -- 找出 owner 数量不是1的项目
ORDER BY owner_count, p.created_at DESC;

-- 如果上面的查询返回空结果,说明所有项目都恰好有1个 owner ✅

-- 步骤6: 显示修复后的项目成员详情
SELECT
  p.id AS project_id,
  p.name AS project_name,
  pm.user_id,
  u.email,
  pm.role,
  pm.joined_at,
  CASE WHEN pm.user_id = p.created_by THEN '✓' ELSE '' END AS is_creator
FROM projects p
JOIN project_members pm ON p.id = pm.project_id
JOIN auth.users u ON pm.user_id = u.id
WHERE p.name = 'Deep heal 深度疗愈'  -- 检查具体项目的修复结果
ORDER BY
  CASE pm.role
    WHEN 'owner' THEN 1
    WHEN 'admin' THEN 2
    WHEN 'member' THEN 3
    WHEN 'viewer' THEN 4
    ELSE 5
  END,
  pm.joined_at;

-- ============================================================================
-- 说明:
-- 1. 此脚本会自动保留项目创建者作为 owner
-- 2. 如果创建者不在 owner 列表中,保留最早加入的 owner
-- 3. 其他 owner 会被降级为 admin,仍保留管理权限
-- 4. 修复后,所有项目都会有且仅有1个 owner
-- ============================================================================
