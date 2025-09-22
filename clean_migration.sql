-- Create time management tables for project management system
-- Tables: three_point_estimates and schedule_alerts

-- Table 1: Three-point estimates
CREATE TABLE IF NOT EXISTS three_point_estimates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
    subtask_id UUID REFERENCES subtasks(id) ON DELETE CASCADE,
    optimistic DECIMAL(10,2) NOT NULL CHECK (optimistic > 0),
    most_likely DECIMAL(10,2) NOT NULL CHECK (most_likely > 0),
    pessimistic DECIMAL(10,2) NOT NULL CHECK (pessimistic > 0),
    expected DECIMAL(10,2) NOT NULL,
    standard_deviation DECIMAL(10,4) NOT NULL,
    variance DECIMAL(10,6) NOT NULL,
    confidence_level INTEGER DEFAULT 68 CHECK (confidence_level IN (68, 95, 99)),
    unit VARCHAR(20) DEFAULT 'hours' CHECK (unit IN ('hours', 'days', 'weeks')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT check_estimates_order CHECK (optimistic <= most_likely AND most_likely <= pessimistic),
    CONSTRAINT check_task_or_subtask CHECK (
        (task_id IS NOT NULL AND subtask_id IS NULL) OR
        (task_id IS NULL AND subtask_id IS NOT NULL)
    )
);

-- Table 2: Schedule alerts
CREATE TABLE IF NOT EXISTS schedule_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    rule_type VARCHAR(50) NOT NULL CHECK (rule_type IN ('delay_risk', 'critical_path_extension', 'resource_conflict', 'milestone_risk')),
    severity VARCHAR(20) NOT NULL DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    trigger_condition TEXT NOT NULL,
    current_value DECIMAL(10,2),
    threshold_value DECIMAL(10,2),
    message TEXT NOT NULL,
    recommended_actions TEXT[],
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    resolved_at TIMESTAMP WITH TIME ZONE NULL
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_three_point_estimates_task_id ON three_point_estimates(task_id);
CREATE INDEX IF NOT EXISTS idx_three_point_estimates_subtask_id ON three_point_estimates(subtask_id);
CREATE INDEX IF NOT EXISTS idx_schedule_alerts_project_id ON schedule_alerts(project_id);
CREATE INDEX IF NOT EXISTS idx_schedule_alerts_severity ON schedule_alerts(severity);
CREATE INDEX IF NOT EXISTS idx_schedule_alerts_active ON schedule_alerts(is_active);

-- Enable Row Level Security
ALTER TABLE three_point_estimates ENABLE ROW LEVEL SECURITY;
ALTER TABLE schedule_alerts ENABLE ROW LEVEL SECURITY;

-- RLS policies for three_point_estimates
CREATE POLICY "Allow all operations on three_point_estimates" ON three_point_estimates FOR ALL USING (true) WITH CHECK (true);

-- RLS policies for schedule_alerts
CREATE POLICY "Allow all operations on schedule_alerts" ON schedule_alerts FOR ALL USING (true) WITH CHECK (true);

-- Create update trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Add update trigger
CREATE TRIGGER update_three_point_estimates_updated_at
    BEFORE UPDATE ON three_point_estimates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();