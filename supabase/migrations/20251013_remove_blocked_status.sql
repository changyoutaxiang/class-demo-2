-- 移除 blocked 状态的数据库迁移
-- 日期: 2025-10-13
-- 描述: 完全移除任务和子任务的 blocked 状态，将现有 blocked 任务转为 todo 状态

-- 1. 将所有 blocked 状态的任务转为 todo 状态
UPDATE tasks SET status = 'todo' WHERE status = 'blocked';

-- 2. 将所有 blocked 状态的子任务转为 todo 状态
UPDATE subtasks SET status = 'todo' WHERE status = 'blocked';

-- 3. 更新 tasks 表的 CHECK 约束
ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_status_check;
ALTER TABLE tasks ADD CONSTRAINT tasks_status_check
CHECK (status IN ('planning', 'todo', 'in_progress', 'done'));

-- 4. 更新 subtasks 表的 CHECK 约束
ALTER TABLE subtasks DROP CONSTRAINT IF EXISTS subtasks_status_check;
ALTER TABLE subtasks ADD CONSTRAINT subtasks_status_check
CHECK (status IN ('planning', 'todo', 'in_progress', 'done'));

-- 5. 更新表注释，说明新的状态选项
COMMENT ON COLUMN tasks.status IS '任务状态：planning（规划中）、todo（待办）、in_progress（进行中）、done（已完成）';
COMMENT ON COLUMN subtasks.status IS '子任务状态：planning（规划中）、todo（待办）、in_progress（进行中）、done（已完成）';
