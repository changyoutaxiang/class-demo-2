-- 修复缺失的 project_members 记录
-- 为所有现有项目自动添加创建者作为 owner 成员

-- 步骤1: 为没有任何成员的项目添加创建者为 owner
INSERT INTO project_members (project_id, user_id, role, joined_at)
SELECT
  p.id AS project_id,
  p.created_by AS user_id,
  'owner' AS role,
  p.created_at AS joined_at
FROM projects p
LEFT JOIN project_members pm ON p.id = pm.project_id AND p.created_by = pm.user_id
WHERE pm.id IS NULL  -- 项目创建者不在成员列表中
  AND p.created_by IS NOT NULL; -- 确保有创建者

-- 步骤2: 验证结果
-- 执行以下查询检查是否所有项目都有至少一个 owner
SELECT
  p.id,
  p.name,
  COUNT(pm.id) AS member_count,
  BOOL_OR(pm.role = 'owner') AS has_owner
FROM projects p
LEFT JOIN project_members pm ON p.id = pm.project_id
GROUP BY p.id, p.name
HAVING NOT BOOL_OR(pm.role = 'owner')  -- 找出没有 owner 的项目
ORDER BY p.created_at DESC;

-- 如果上面的查询返回空结果,说明所有项目都有 owner 了
