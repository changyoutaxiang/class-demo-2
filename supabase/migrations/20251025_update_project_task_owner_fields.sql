-- ============================================================================
-- 更新项目和任务的负责人字段结构
-- 创建时间: 2025-10-25
-- 用途:
--   1. 将 tasks.assigned_to 从引用 auth.users 改为引用 users 表
--   2. 为 projects 表添加 owner_id 字段引用 users 表
--   3. 保留原有的 owner 字段（文本）作为备用
-- ============================================================================

-- ============================================================================
-- 第一部分: 修改 tasks 表
-- ============================================================================

-- 1. 备份现有的 assigned_to 数据到临时列
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS assigned_to_backup UUID;
UPDATE tasks SET assigned_to_backup = assigned_to WHERE assigned_to IS NOT NULL;

-- 2. 删除旧的外键约束
ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_assigned_to_fkey;

-- 3. 删除旧的 assigned_to 列
ALTER TABLE tasks DROP COLUMN IF EXISTS assigned_to;

-- 4. 重新创建 assigned_to 列，引用 users 表
ALTER TABLE tasks ADD COLUMN assigned_to UUID REFERENCES users(id) ON DELETE SET NULL;

-- 5. 创建索引优化查询性能
CREATE INDEX IF NOT EXISTS idx_tasks_assigned_to ON tasks(assigned_to);

-- 6. 添加注释
COMMENT ON COLUMN tasks.assigned_to IS '任务负责人 (引用 users 表，支持虚拟用户)';

-- ============================================================================
-- 第二部分: 修改 projects 表
-- ============================================================================

-- 1. 添加 owner_id 字段（引用 users 表）
ALTER TABLE projects ADD COLUMN IF NOT EXISTS owner_id UUID REFERENCES users(id) ON DELETE SET NULL;

-- 2. 创建索引优化查询性能
CREATE INDEX IF NOT EXISTS idx_projects_owner_id ON projects(owner_id);

-- 3. 添加注释
COMMENT ON COLUMN projects.owner_id IS '项目负责人 (引用 users 表，支持虚拟用户)';
COMMENT ON COLUMN projects.owner IS '项目负责人姓名 (文本字段，备用)';

-- 4. 添加 created_by 字段（引用 auth.users，记录创建者）
ALTER TABLE projects ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

-- 5. 创建索引
CREATE INDEX IF NOT EXISTS idx_projects_created_by ON projects(created_by);

-- 6. 添加注释
COMMENT ON COLUMN projects.created_by IS '项目创建者 (引用 auth.users，记录谁创建了这个项目)';

-- ============================================================================
-- 第三部分: 同样为 tasks 表添加 created_by 字段
-- ============================================================================

-- 1. 添加 created_by 字段（如果不存在）
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

-- 2. 创建索引
CREATE INDEX IF NOT EXISTS idx_tasks_created_by ON tasks(created_by);

-- 3. 添加注释
COMMENT ON COLUMN tasks.created_by IS '任务创建者 (引用 auth.users，记录谁创建了这个任务)';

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
  AND column_name IN ('assigned_to', 'owner', 'created_by', 'assigned_to_backup')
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
  AND column_name IN ('owner_id', 'owner', 'created_by')
ORDER BY ordinal_position;

-- 显示成功消息
SELECT '✅ 项目和任务负责人字段更新完成' AS status;
SELECT '⚠️  注意：原有的 tasks.assigned_to 数据已备份到 assigned_to_backup 列' AS note;
SELECT '💡 提示：如需恢复数据，请手动将 auth.users 映射到 users 表' AS hint;
