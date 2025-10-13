-- 迁移文件：移除 pending 状态
-- 创建时间：2025-10-13
-- 目的：完全移除 pending/搁置中 状态，简化任务状态机

-- 1. 先将所有 pending 状态的任务和子任务改为 blocked（阻塞中）
-- 这样可以保留这些任务，用户可以后续手动调整

UPDATE tasks
SET status = 'blocked'
WHERE status = 'pending';

UPDATE subtasks
SET status = 'blocked'
WHERE status = 'pending';

-- 2. 修改 tasks 表的 CHECK 约束，移除 pending
ALTER TABLE tasks
DROP CONSTRAINT IF EXISTS tasks_status_check;

ALTER TABLE tasks
ADD CONSTRAINT tasks_status_check
CHECK (status IN ('planning', 'todo', 'in_progress', 'done', 'blocked'));

-- 3. 修改 subtasks 表的 CHECK 约束，移除 pending
ALTER TABLE subtasks
DROP CONSTRAINT IF EXISTS subtasks_status_check;

ALTER TABLE subtasks
ADD CONSTRAINT subtasks_status_check
CHECK (status IN ('planning', 'todo', 'in_progress', 'done', 'blocked'));

-- 4. 添加注释说明
COMMENT ON COLUMN tasks.status IS '任务状态：planning（规划中）、todo（待办）、in_progress（进行中）、done（已完成）、blocked（阻塞中）';
COMMENT ON COLUMN subtasks.status IS '子任务状态：planning（规划中）、todo（待办）、in_progress（进行中）、done（已完成）、blocked（阻塞中）';
