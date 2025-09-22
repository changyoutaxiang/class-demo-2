-- ========================================
-- 为tasks表添加预算/成本字段
-- 创建日期: 2025-09-22
-- ========================================

-- 为tasks表添加预算和成本字段
ALTER TABLE tasks
ADD COLUMN IF NOT EXISTS estimated_cost DECIMAL(10,2),
ADD COLUMN IF NOT EXISTS actual_cost DECIMAL(10,2);

-- 为subtasks表也添加相同字段
ALTER TABLE subtasks
ADD COLUMN IF NOT EXISTS estimated_cost DECIMAL(10,2),
ADD COLUMN IF NOT EXISTS actual_cost DECIMAL(10,2);

-- 添加注释说明
COMMENT ON COLUMN tasks.estimated_cost IS '任务预估成本';
COMMENT ON COLUMN tasks.actual_cost IS '任务实际成本';
COMMENT ON COLUMN subtasks.estimated_cost IS '子任务预估成本';
COMMENT ON COLUMN subtasks.actual_cost IS '子任务实际成本';

-- 完成提示
DO $$
BEGIN
    RAISE NOTICE '任务预算/成本字段添加完成！';
    RAISE NOTICE '已为tasks和subtasks表添加estimated_cost和actual_cost字段';
END $$;