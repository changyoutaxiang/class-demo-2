-- 为项目预算表添加实际成本字段
ALTER TABLE project_budgets
ADD COLUMN actual_cost DECIMAL(15,2) DEFAULT 0;

-- 添加注释
COMMENT ON COLUMN project_budgets.actual_cost IS '项目实际成本';