-- 添加预算编号和名称字段（如果不存在）
DO $$
BEGIN
    -- 添加 budget_id 列
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'project_budgets'
        AND column_name = 'budget_id'
    ) THEN
        ALTER TABLE project_budgets ADD COLUMN budget_id VARCHAR(20);
    END IF;

    -- 添加 budget_name 列
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'project_budgets'
        AND column_name = 'budget_name'
    ) THEN
        ALTER TABLE project_budgets ADD COLUMN budget_name VARCHAR(255);
    END IF;

    -- 添加 description 列
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'project_budgets'
        AND column_name = 'description'
    ) THEN
        ALTER TABLE project_budgets ADD COLUMN description TEXT;
    END IF;

    -- 添加 category 列
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'project_budgets'
        AND column_name = 'category'
    ) THEN
        ALTER TABLE project_budgets ADD COLUMN category VARCHAR(50) DEFAULT 'development';
    END IF;

    -- 添加 status 列
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'project_budgets'
        AND column_name = 'status'
    ) THEN
        ALTER TABLE project_budgets ADD COLUMN status VARCHAR(50) DEFAULT 'active';
    END IF;

    -- 添加 planned_value 列（单值）
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'project_budgets'
        AND column_name = 'planned_value'
        AND data_type = 'numeric'
    ) THEN
        -- 如果存在数组类型的 planned_value，先删除
        IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_name = 'project_budgets'
            AND column_name = 'planned_value'
        ) THEN
            ALTER TABLE project_budgets DROP COLUMN planned_value;
        END IF;
        ALTER TABLE project_budgets ADD COLUMN planned_value NUMERIC(15,2) DEFAULT 0;
    END IF;

    -- 添加 earned_value 列（单值）
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'project_budgets'
        AND column_name = 'earned_value'
        AND data_type = 'numeric'
    ) THEN
        -- 如果存在数组类型的 earned_value，先删除
        IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_name = 'project_budgets'
            AND column_name = 'earned_value'
        ) THEN
            ALTER TABLE project_budgets DROP COLUMN earned_value;
        END IF;
        ALTER TABLE project_budgets ADD COLUMN earned_value NUMERIC(15,2) DEFAULT 0;
    END IF;

END $$;

-- 为编号字段创建索引以提高查询性能
CREATE INDEX IF NOT EXISTS idx_project_budgets_budget_id ON project_budgets(budget_id);
CREATE INDEX IF NOT EXISTS idx_project_budgets_project_id ON project_budgets(project_id);

-- 输出当前表结构
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_name = 'project_budgets'
ORDER BY ordinal_position;