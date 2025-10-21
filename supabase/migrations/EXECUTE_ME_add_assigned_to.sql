-- ============================================================================
-- 快速修复: 添加 tasks.assigned_to 字段
-- 执行方式: 复制以下内容到 Supabase SQL Editor 执行
-- ============================================================================

-- 1. 添加 assigned_to 字段
ALTER TABLE tasks
ADD COLUMN IF NOT EXISTS assigned_to UUID REFERENCES auth.users(id) ON DELETE SET NULL;

-- 2. 创建索引优化查询性能
CREATE INDEX IF NOT EXISTS idx_tasks_assigned_to ON tasks(assigned_to);

-- 3. 添加注释
COMMENT ON COLUMN tasks.assigned_to IS '任务负责人 (单一负责人)';

-- 4. 验证字段已添加
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'tasks' AND column_name = 'assigned_to';
