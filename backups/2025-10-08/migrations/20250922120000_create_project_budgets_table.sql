-- ========================================
-- 创建项目预算表
-- 日期: 2025-09-22
-- 功能: 管理项目预算和实际成本
-- ========================================

-- 创建项目预算表
CREATE TABLE IF NOT EXISTS project_budgets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL,
    total_budget DECIMAL(15,2) DEFAULT 0,
    actual_cost DECIMAL(15,2) DEFAULT 0,
    currency VARCHAR(10) DEFAULT 'CNY',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- 外键约束
    CONSTRAINT project_budgets_project_id_fkey
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,

    -- 确保每个项目只有一个预算记录
    CONSTRAINT project_budgets_project_id_unique UNIQUE (project_id)
);

-- 创建索引以提高查询性能
CREATE INDEX IF NOT EXISTS idx_project_budgets_project_id ON project_budgets(project_id);

-- 启用RLS
ALTER TABLE project_budgets ENABLE ROW LEVEL SECURITY;

-- 创建允许所有操作的策略（适合个人使用）
CREATE POLICY "project_budgets_policy" ON project_budgets
    FOR ALL USING (true) WITH CHECK (true);

-- 创建触发器自动更新 updated_at 字段
CREATE OR REPLACE FUNCTION update_project_budgets_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER project_budgets_updated_at_trigger
    BEFORE UPDATE ON project_budgets
    FOR EACH ROW
    EXECUTE FUNCTION update_project_budgets_updated_at();

-- 创建验证触发器，确保金额为正数
CREATE OR REPLACE FUNCTION validate_project_budget_amounts()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.total_budget < 0 THEN
        RAISE EXCEPTION '总预算不能为负数';
    END IF;

    IF NEW.actual_cost < 0 THEN
        RAISE EXCEPTION '实际成本不能为负数';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER project_budgets_validation_trigger
    BEFORE INSERT OR UPDATE ON project_budgets
    FOR EACH ROW
    EXECUTE FUNCTION validate_project_budget_amounts();

RAISE NOTICE '✅ project_budgets 表创建成功！';
RAISE NOTICE '✅ 项目预算功能现在可以正常工作了！';