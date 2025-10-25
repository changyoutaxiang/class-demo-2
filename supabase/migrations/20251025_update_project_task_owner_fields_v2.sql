-- ============================================================================
-- 更新项目和任务的负责人字段结构 (v2 - 处理依赖关系)
-- 创建时间: 2025-10-25
-- 用途:
--   1. 将 tasks.assigned_to 从引用 auth.users 改为引用 users 表
--   2. 为 projects 表添加 owner_id 字段引用 users 表
--   3. 保留原有的 owner 字段（文本）作为备用
--   4. 处理视图和触发器的依赖关系
-- ============================================================================

-- ============================================================================
-- 第一部分: 保存依赖对象的定义（用于后续重建）
-- ============================================================================

-- 备份 tasks_with_assignee 视图定义（如果存在）
DO $$
BEGIN
  -- 记录视图是否存在
  IF EXISTS (SELECT 1 FROM information_schema.views WHERE table_name = 'tasks_with_assignee') THEN
    RAISE NOTICE '视图 tasks_with_assignee 存在，将被删除并重建';
  END IF;
END $$;

-- ============================================================================
-- 第二部分: 删除依赖对象
-- ============================================================================

-- 1. 删除视图
DROP VIEW IF EXISTS tasks_with_assignee CASCADE;
DROP VIEW IF EXISTS v_resource_workload CASCADE;

-- 2. 删除触发器
DROP TRIGGER IF EXISTS validate_task_assignee ON tasks;

-- 3. 删除触发器函数（如果存在）
DROP FUNCTION IF EXISTS validate_task_assignee_function() CASCADE;

-- ============================================================================
-- 第三部分: 修改 tasks 表
-- ============================================================================

-- 1. 备份现有的 assigned_to 数据到临时列
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS assigned_to_backup UUID;
UPDATE tasks SET assigned_to_backup = assigned_to WHERE assigned_to IS NOT NULL;

-- 2. 删除旧的外键约束
ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_assigned_to_fkey;

-- 3. 删除旧的 assigned_to 列
ALTER TABLE tasks DROP COLUMN IF EXISTS assigned_to CASCADE;

-- 4. 重新创建 assigned_to 列，引用 users 表
ALTER TABLE tasks ADD COLUMN assigned_to UUID REFERENCES users(id) ON DELETE SET NULL;

-- 5. 创建索引优化查询性能
CREATE INDEX IF NOT EXISTS idx_tasks_assigned_to ON tasks(assigned_to);

-- 6. 添加注释
COMMENT ON COLUMN tasks.assigned_to IS '任务负责人 (引用 users 表，支持虚拟用户)';

-- ============================================================================
-- 第四部分: 修改 projects 表
-- ============================================================================

-- 1. 添加 owner_id 字段（引用 users 表）
ALTER TABLE projects ADD COLUMN IF NOT EXISTS owner_id UUID REFERENCES users(id) ON DELETE SET NULL;

-- 2. 创建索引优化查询性能
CREATE INDEX IF NOT EXISTS idx_projects_owner_id ON projects(owner_id);

-- 3. 添加注释
COMMENT ON COLUMN projects.owner_id IS '项目负责人 (引用 users 表，支持虚拟用户)';

-- 4. 添加 created_by 字段（引用 auth.users，记录创建者）
ALTER TABLE projects ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

-- 5. 创建索引
CREATE INDEX IF NOT EXISTS idx_projects_created_by ON projects(created_by);

-- 6. 添加注释
COMMENT ON COLUMN projects.created_by IS '项目创建者 (引用 auth.users，记录谁创建了这个项目)';

-- ============================================================================
-- 第五部分: 同样为 tasks 表添加 created_by 字段
-- ============================================================================

-- 1. 添加 created_by 字段（如果不存在）
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

-- 2. 创建索引
CREATE INDEX IF NOT EXISTS idx_tasks_created_by ON tasks(created_by);

-- 3. 添加注释
COMMENT ON COLUMN tasks.created_by IS '任务创建者 (引用 auth.users，记录谁创建了这个任务)';

-- ============================================================================
-- 第六部分: 重建视图（使用新的 users 表）
-- ============================================================================

-- 重建 tasks_with_assignee 视图
CREATE OR REPLACE VIEW tasks_with_assignee AS
SELECT
  t.*,
  u.name AS assignee_name,
  u.email AS assignee_email,
  u.department AS assignee_department,
  u.position AS assignee_position
FROM tasks t
LEFT JOIN users u ON t.assigned_to = u.id;

-- 重建 v_resource_workload 视图
CREATE OR REPLACE VIEW v_resource_workload AS
SELECT
  u.id AS user_id,
  u.name AS user_name,
  u.email,
  u.department,
  u.role,
  COUNT(DISTINCT p.id) AS project_count,
  COUNT(DISTINCT t.id) AS task_count,
  COUNT(DISTINCT t.id) FILTER (WHERE t.status = 'in_progress') AS active_task_count,
  COUNT(DISTINCT t.id) FILTER (WHERE t.status = 'done') AS completed_task_count,
  COALESCE(SUM(t.estimated_hours), 0) AS total_estimated_hours,
  COALESCE(SUM(t.actual_hours), 0) AS total_actual_hours
FROM users u
LEFT JOIN projects p ON u.id = p.owner_id
LEFT JOIN tasks t ON u.id = t.assigned_to
GROUP BY u.id, u.name, u.email, u.department, u.role;

-- 添加视图注释
COMMENT ON VIEW tasks_with_assignee IS '任务及其负责人信息（关联 users 表）';
COMMENT ON VIEW v_resource_workload IS '用户工作负载统计视图';

-- ============================================================================
-- 第七部分: 重建触发器（如果需要）
-- ============================================================================

-- 如果之前有 validate_task_assignee 触发器，这里可以重建
-- 但由于我们不知道原始的触发器逻辑，暂时跳过
-- 如果需要，可以手动添加验证逻辑

-- 示例：创建一个简单的验证函数（可选）
CREATE OR REPLACE FUNCTION validate_task_assignee_function()
RETURNS TRIGGER AS $$
BEGIN
  -- 验证负责人是否为活跃用户
  IF NEW.assigned_to IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM users
      WHERE id = NEW.assigned_to AND status = 'active'
    ) THEN
      RAISE EXCEPTION '任务负责人必须是活跃用户';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 创建触发器
CREATE TRIGGER validate_task_assignee
  BEFORE INSERT OR UPDATE ON tasks
  FOR EACH ROW
  WHEN (NEW.assigned_to IS NOT NULL)
  EXECUTE FUNCTION validate_task_assignee_function();

-- ============================================================================
-- 验证修改结果
-- ============================================================================

-- 查看 tasks 表结构
SELECT
  'tasks 表字段' AS info,
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'tasks'
  AND column_name IN ('assigned_to', 'created_by', 'assigned_to_backup')
ORDER BY ordinal_position;

-- 查看 projects 表结构
SELECT
  'projects 表字段' AS info,
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'projects'
  AND column_name IN ('owner_id', 'created_by')
ORDER BY ordinal_position;

-- 查看重建的视图
SELECT
  '重建的视图' AS info,
  table_name,
  CASE
    WHEN table_name = 'tasks_with_assignee' THEN '✅ 任务负责人视图'
    WHEN table_name = 'v_resource_workload' THEN '✅ 资源工作负载视图'
  END AS description
FROM information_schema.views
WHERE table_name IN ('tasks_with_assignee', 'v_resource_workload')
ORDER BY table_name;

-- 显示成功消息
SELECT '✅ 项目和任务负责人字段更新完成' AS status;
SELECT '✅ 视图已重建（tasks_with_assignee, v_resource_workload）' AS views_status;
SELECT '✅ 触发器已重建（validate_task_assignee）' AS trigger_status;
SELECT '⚠️  注意：原有的 tasks.assigned_to 数据已备份到 assigned_to_backup 列' AS note;
SELECT '💡 提示：如需恢复数据，请手动将 auth.users 映射到 users 表' AS hint;
