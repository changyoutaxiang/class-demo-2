-- ========================================
-- Phase 2: 专业项目管理表
-- 创建日期: 2025-09-21
-- ========================================

-- 1. 项目预算表
CREATE TABLE IF NOT EXISTS project_budgets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    total_budget DECIMAL(15,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'CNY',
    planned_value JSONB DEFAULT '[]',  -- PV按月记录
    earned_value JSONB DEFAULT '[]',   -- EV按月记录
    actual_cost JSONB DEFAULT '[]',    -- AC按月记录
    baseline_budget DECIMAL(15,2),
    contingency_reserve DECIMAL(15,2) DEFAULT 0,
    management_reserve DECIMAL(15,2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. 风险管理表
CREATE TABLE IF NOT EXISTS project_risks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    risk_id VARCHAR(20) NOT NULL,  -- R001, R002等
    risk_name VARCHAR(200) NOT NULL,
    description TEXT,
    category VARCHAR(20) CHECK (category IN (
        'technical', 'schedule', 'cost',
        'resource', 'external', 'quality'
    )),
    probability INTEGER CHECK (probability BETWEEN 1 AND 5),
    impact INTEGER CHECK (impact BETWEEN 1 AND 5),
    risk_score INTEGER GENERATED ALWAYS AS (probability * impact) STORED,
    status VARCHAR(20) DEFAULT 'identified' CHECK (status IN (
        'identified', 'assessed', 'mitigated', 'closed', 'occurred'
    )),
    response_strategy VARCHAR(20) CHECK (response_strategy IN (
        'avoid', 'mitigate', 'transfer', 'accept'
    )),
    mitigation_plan TEXT,
    contingency_plan TEXT,
    owner VARCHAR(100),
    due_date DATE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(project_id, risk_id)
);

-- 3. 资源管理表
CREATE TABLE IF NOT EXISTS resources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    type VARCHAR(20) CHECK (type IN (
        'human', 'equipment', 'material', 'financial'
    )),
    skills TEXT[],
    department VARCHAR(100),
    cost_per_hour DECIMAL(8,2),
    availability_hours INTEGER DEFAULT 40,
    efficiency_rating DECIMAL(3,2) DEFAULT 1.0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. 资源分配表
CREATE TABLE IF NOT EXISTS resource_allocations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    resource_id UUID REFERENCES resources(id) ON DELETE CASCADE,
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
    allocated_hours DECIMAL(8,2) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    utilization_rate DECIMAL(5,2),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CHECK (
        (project_id IS NOT NULL AND task_id IS NULL) OR
        (project_id IS NULL AND task_id IS NOT NULL)
    )
);

-- 5. 项目基线表
CREATE TABLE IF NOT EXISTS project_baselines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    baseline_name VARCHAR(100) NOT NULL,
    baseline_type VARCHAR(20) CHECK (baseline_type IN (
        'schedule', 'cost', 'scope', 'integrated'
    )),
    baseline_date DATE NOT NULL,
    baseline_data JSONB NOT NULL,
    is_current BOOLEAN DEFAULT FALSE,
    approved_by VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_budgets_project ON project_budgets(project_id);
CREATE INDEX IF NOT EXISTS idx_risks_project ON project_risks(project_id);
CREATE INDEX IF NOT EXISTS idx_risks_score ON project_risks(risk_score DESC);
CREATE INDEX IF NOT EXISTS idx_allocations_resource ON resource_allocations(resource_id);
CREATE INDEX IF NOT EXISTS idx_allocations_dates ON resource_allocations(start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_baselines_project ON project_baselines(project_id);

-- 创建触发器函数（如果不存在）
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 创建触发器
DROP TRIGGER IF EXISTS update_project_budgets_updated_at ON project_budgets;
CREATE TRIGGER update_project_budgets_updated_at
    BEFORE UPDATE ON project_budgets
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_project_risks_updated_at ON project_risks;
CREATE TRIGGER update_project_risks_updated_at
    BEFORE UPDATE ON project_risks
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Row Level Security (RLS) 策略
ALTER TABLE project_budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_risks ENABLE ROW LEVEL SECURITY;
ALTER TABLE resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE resource_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_baselines ENABLE ROW LEVEL SECURITY;

-- project_budgets的RLS策略
CREATE POLICY "允许所有用户查看project_budgets" ON project_budgets FOR SELECT USING (true);
CREATE POLICY "允许所有用户创建project_budgets" ON project_budgets FOR INSERT WITH CHECK (true);
CREATE POLICY "允许所有用户更新project_budgets" ON project_budgets FOR UPDATE USING (true);
CREATE POLICY "允许所有用户删除project_budgets" ON project_budgets FOR DELETE USING (true);

-- project_risks的RLS策略
CREATE POLICY "允许所有用户查看project_risks" ON project_risks FOR SELECT USING (true);
CREATE POLICY "允许所有用户创建project_risks" ON project_risks FOR INSERT WITH CHECK (true);
CREATE POLICY "允许所有用户更新project_risks" ON project_risks FOR UPDATE USING (true);
CREATE POLICY "允许所有用户删除project_risks" ON project_risks FOR DELETE USING (true);

-- resources的RLS策略
CREATE POLICY "允许所有用户查看resources" ON resources FOR SELECT USING (true);
CREATE POLICY "允许所有用户创建resources" ON resources FOR INSERT WITH CHECK (true);
CREATE POLICY "允许所有用户更新resources" ON resources FOR UPDATE USING (true);
CREATE POLICY "允许所有用户删除resources" ON resources FOR DELETE USING (true);

-- resource_allocations的RLS策略
CREATE POLICY "允许所有用户查看resource_allocations" ON resource_allocations FOR SELECT USING (true);
CREATE POLICY "允许所有用户创建resource_allocations" ON resource_allocations FOR INSERT WITH CHECK (true);
CREATE POLICY "允许所有用户更新resource_allocations" ON resource_allocations FOR UPDATE USING (true);
CREATE POLICY "允许所有用户删除resource_allocations" ON resource_allocations FOR DELETE USING (true);

-- project_baselines的RLS策略
CREATE POLICY "允许所有用户查看project_baselines" ON project_baselines FOR SELECT USING (true);
CREATE POLICY "允许所有用户创建project_baselines" ON project_baselines FOR INSERT WITH CHECK (true);
CREATE POLICY "允许所有用户更新project_baselines" ON project_baselines FOR UPDATE USING (true);
CREATE POLICY "允许所有用户删除project_baselines" ON project_baselines FOR DELETE USING (true);

-- 插入一些示例资源数据
INSERT INTO resources (name, type, department, cost_per_hour, availability_hours, skills) VALUES
('张三', 'human', '技术部', 200.00, 40, ARRAY['前端开发', 'React', 'TypeScript']),
('李四', 'human', '技术部', 180.00, 40, ARRAY['后端开发', 'Node.js', '数据库']),
('王五', 'human', '设计部', 150.00, 35, ARRAY['UI设计', 'Figma', '原型设计']),
('赵六', 'human', '产品部', 170.00, 40, ARRAY['产品管理', '需求分析', '项目协调']);

-- 完成提示
DO $$
BEGIN
    RAISE NOTICE '专业项目管理表创建完成！';
    RAISE NOTICE '已创建表：project_budgets, project_risks, resources, resource_allocations, project_baselines';
    RAISE NOTICE '已添加示例资源数据';
END $$;