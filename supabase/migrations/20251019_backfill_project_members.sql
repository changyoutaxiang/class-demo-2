-- ============================================================================
-- 迁移: 为现有项目补充 project_members 记录
-- 日期: 2025-10-19
-- 目的: 修复历史数据问题 - 为所有没有成员记录的项目添加创建者为 owner
-- ============================================================================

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
AND p.created_by IS NOT NULL;

-- 输出修复的记录数
DO $$
DECLARE
  fixed_count INTEGER;
BEGIN
  GET DIAGNOSTICS fixed_count = ROW_COUNT;
  RAISE NOTICE '已为 % 个项目补充创建者成员记录', fixed_count;
END $$;
