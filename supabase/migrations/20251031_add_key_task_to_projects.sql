-- 添加关键任务字段到 projects 表
-- 用于用户手动标记当前项目最重要的任务

-- 添加 key_task 字段（存储关键任务的描述）
ALTER TABLE projects
ADD COLUMN IF NOT EXISTS key_task TEXT;

-- 添加注释说明
COMMENT ON COLUMN projects.key_task IS '项目关键任务描述（用户手动标记，每个项目最多1个）';

-- 添加 key_task_id 字段（存储关键任务的 ID，方便关联）
ALTER TABLE projects
ADD COLUMN IF NOT EXISTS key_task_id UUID REFERENCES tasks(id) ON DELETE SET NULL;

-- 添加注释说明
COMMENT ON COLUMN projects.key_task_id IS '关键任务 ID（指向 tasks 表，删除任务时自动清空）';

-- 创建索引加速查询
CREATE INDEX IF NOT EXISTS idx_projects_key_task_id ON projects(key_task_id);
