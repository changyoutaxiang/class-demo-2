-- 移除子任务层面的时间统计功能
-- 日期: 2025-10-10
-- 说明: 根据用户反馈,子任务层面的时间统计功能实际使用中没有用处,因此完全移除

-- 1. 删除可能存在的依赖视图 (如果存在)
DROP VIEW IF EXISTS subtask_with_dependencies CASCADE;

-- 2. 删除 time_entries 表中的 subtask_id 外键约束
ALTER TABLE time_entries
DROP CONSTRAINT IF EXISTS time_entries_subtask_id_fkey;

-- 3. 删除 time_entries 表中的 subtask_id 列 (使用 CASCADE 删除依赖)
ALTER TABLE time_entries
DROP COLUMN IF EXISTS subtask_id CASCADE;

-- 4. 删除 time_entries 表中与 subtask 相关的 CHECK 约束
ALTER TABLE time_entries
DROP CONSTRAINT IF EXISTS time_entries_check;

-- 5. 重新添加只检查 task_id 的 CHECK 约束
ALTER TABLE time_entries
ADD CONSTRAINT time_entries_check CHECK (task_id IS NOT NULL);

-- 6. 删除 subtasks 表中的时间相关字段 (使用 CASCADE 删除依赖对象)
ALTER TABLE subtasks
DROP COLUMN IF EXISTS estimated_hours CASCADE;

ALTER TABLE subtasks
DROP COLUMN IF EXISTS actual_hours CASCADE;

-- 7. 删除 time_entries 表中 subtask_id 的索引 (如果还存在)
DROP INDEX IF EXISTS idx_time_entries_subtask_id;

-- 8. 注释说明
COMMENT ON TABLE time_entries IS '时间记录表 - 仅用于任务层面的时间跟踪';
COMMENT ON TABLE subtasks IS '子任务表 - 不包含时间统计功能';
