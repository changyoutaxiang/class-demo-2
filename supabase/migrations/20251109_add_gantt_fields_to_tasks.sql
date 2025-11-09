-- 为 tasks 表添加甘特图所需字段
-- 日期: 2025-11-09
-- 用途: 支持 frappe-gantt 甘特图功能
--
-- 注意：start_date 和 end_date 字段已存在，不需要添加
-- 本次迁移仅添加 progress 字段

-- 添加 progress 字段（任务进度百分比 0-100）
ALTER TABLE tasks
ADD COLUMN IF NOT EXISTS progress INTEGER DEFAULT 0
CHECK (progress >= 0 AND progress <= 100);

-- 创建索引优化查询性能
CREATE INDEX IF NOT EXISTS idx_tasks_progress ON tasks(progress);

-- 复合索引：项目+日期范围（甘特图常用查询）
CREATE INDEX IF NOT EXISTS idx_tasks_project_date_range
ON tasks(project_id, start_date, end_date)
WHERE start_date IS NOT NULL AND end_date IS NOT NULL;

-- 创建更新时间戳触发器（如果还没有的话）
CREATE TRIGGER update_tasks_updated_at
    BEFORE UPDATE ON tasks
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- 添加注释
COMMENT ON COLUMN tasks.progress IS '任务完成进度百分比（0-100），用于甘特图进度条显示';
COMMENT ON COLUMN tasks.start_date IS '任务计划开始日期，用于甘特图显示';
COMMENT ON COLUMN tasks.end_date IS '任务计划结束日期，用于甘特图显示';
