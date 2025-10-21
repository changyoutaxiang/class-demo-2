-- ============================================================================
-- 数据迁移: tasks.owner (VARCHAR) → tasks.assigned_to (UUID)
-- 日期: 2025-10-21
-- 目的: 将旧的 owner 文本字段数据迁移到新的 assigned_to UUID 字段
-- 依赖: EXECUTE_ME_add_assigned_to.sql 必须先执行
-- ============================================================================

-- 步骤1: 迁移任务负责人数据
-- 尝试通过 email 或 full_name 匹配用户
UPDATE tasks t
SET assigned_to = u.id
FROM auth.users u
WHERE t.owner IS NOT NULL
  AND t.owner != ''
  AND t.assigned_to IS NULL  -- 只更新还没有 assigned_to 的任务
  AND (
    u.email = t.owner OR
    u.raw_user_meta_data->>'full_name' = t.owner
  );

-- 步骤2: 输出迁移统计信息
DO $$
DECLARE
  total_tasks INTEGER;
  migrated_tasks INTEGER;
  unmigrated_tasks INTEGER;
BEGIN
  -- 统计总任务数
  SELECT COUNT(*) INTO total_tasks FROM tasks WHERE owner IS NOT NULL AND owner != '';

  -- 统计已迁移任务数
  SELECT COUNT(*) INTO migrated_tasks
  FROM tasks
  WHERE owner IS NOT NULL AND owner != '' AND assigned_to IS NOT NULL;

  -- 统计未迁移任务数
  SELECT COUNT(*) INTO unmigrated_tasks
  FROM tasks
  WHERE owner IS NOT NULL AND owner != '' AND assigned_to IS NULL;

  RAISE NOTICE '=== 任务负责人数据迁移统计 ===';
  RAISE NOTICE '总任务数(有owner字段): %', total_tasks;
  RAISE NOTICE '成功迁移: %', migrated_tasks;
  RAISE NOTICE '未能迁移: %', unmigrated_tasks;

  IF unmigrated_tasks > 0 THEN
    RAISE NOTICE '提示: 有 % 个任务的 owner 字段无法匹配到用户,这些任务的 assigned_to 保持为 NULL', unmigrated_tasks;
    RAISE NOTICE '请检查这些任务的 owner 字段是否有效';
  END IF;
END $$;

-- 步骤3: 显示未能迁移的任务详情(如果有)
SELECT
  t.id,
  t.name AS task_name,
  t.owner AS old_owner_value,
  t.assigned_to,
  p.name AS project_name
FROM tasks t
LEFT JOIN projects p ON t.project_id = p.id
WHERE t.owner IS NOT NULL
  AND t.owner != ''
  AND t.assigned_to IS NULL
ORDER BY t.created_at DESC
LIMIT 20;

-- 步骤4: 验证迁移结果
-- 检查是否有 assigned_to 用户不在对应项目的成员列表中
SELECT
  t.id,
  t.name AS task_name,
  t.assigned_to,
  p.name AS project_name,
  u.email AS assignee_email
FROM tasks t
JOIN projects p ON t.project_id = p.id
JOIN auth.users u ON t.assigned_to = u.id
LEFT JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = t.assigned_to
WHERE t.assigned_to IS NOT NULL
  AND pm.id IS NULL  -- 负责人不在项目成员中
ORDER BY t.created_at DESC;

-- 如果上面的查询返回结果,说明有任务的负责人不是项目成员
-- 这种情况需要手动处理:
-- 方案1: 将这些用户添加到项目成员中
-- 方案2: 将这些任务的 assigned_to 设为 NULL
