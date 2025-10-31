-- 添加关键任务字段到 projects 表
-- 用于用户手动标记当前项目最重要的任务

-- 添加 key_task 字段（存储关键任务的描述）
ALTER TABLE projects
ADD COLUMN IF NOT EXISTS key_task TEXT;

-- 添加注释说明
COMMENT ON COLUMN projects.key_task IS '项目关键任务描述（用户手动标记，每个项目最多1个）';

-- 添加 key_task_id 字段（存储关键任务的 ID，方便关联）
-- 重要：使用命名约束以避免与 tasks.project_id 的双向关系冲突
ALTER TABLE projects
ADD COLUMN IF NOT EXISTS key_task_id UUID;

-- 添加命名的外键约束
-- 约束名：fk_projects_key_task
-- 这样在 Supabase 查询时可以通过 tasks!fk_projects_key_task 明确指定关系
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_projects_key_task'
  ) THEN
    ALTER TABLE projects
    ADD CONSTRAINT fk_projects_key_task
    FOREIGN KEY (key_task_id)
    REFERENCES tasks(id)
    ON DELETE SET NULL;
  END IF;
END $$;

-- 添加注释说明
COMMENT ON COLUMN projects.key_task_id IS '关键任务 ID（指向 tasks 表，删除任务时自动清空）';

-- 创建索引加速查询
CREATE INDEX IF NOT EXISTS idx_projects_key_task_id ON projects(key_task_id);
