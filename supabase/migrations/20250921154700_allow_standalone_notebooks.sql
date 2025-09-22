-- 允许创建独立的记事本（不关联项目或任务）
-- Created: 2025-01-21

-- 删除原有的检查约束
ALTER TABLE notebooks DROP CONSTRAINT IF EXISTS notebooks_check;

-- 添加新的检查约束：允许独立记事本，但不允许同时关联项目和任务
ALTER TABLE notebooks
ADD CONSTRAINT notebooks_check
CHECK (
    -- 可以不关联任何项目或任务（独立记事本）
    (project_id IS NULL AND task_id IS NULL) OR
    -- 或者只关联项目
    (project_id IS NOT NULL AND task_id IS NULL) OR
    -- 或者只关联任务
    (project_id IS NULL AND task_id IS NOT NULL)
);

-- 添加注释
COMMENT ON COLUMN notebooks.project_id IS '关联的项目ID（可选）';
COMMENT ON COLUMN notebooks.task_id IS '关联的任务ID（可选）';