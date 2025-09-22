-- Create time management related tables
-- This file creates database tables required for three-point estimation and schedule alert features

-- 1. Three-point estimates table
CREATE TABLE IF NOT EXISTS three_point_estimates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
    subtask_id UUID REFERENCES subtasks(id) ON DELETE CASCADE,
    optimistic DECIMAL(10,2) NOT NULL CHECK (optimistic > 0),
    most_likely DECIMAL(10,2) NOT NULL CHECK (most_likely > 0),
    pessimistic DECIMAL(10,2) NOT NULL CHECK (pessimistic > 0),
    expected DECIMAL(10,2) NOT NULL, -- (O + 4M + P) / 6
    standard_deviation DECIMAL(10,4) NOT NULL, -- (P - O) / 6
    variance DECIMAL(10,6) NOT NULL, -- standard deviation squared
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

-- 2. Schedule alerts table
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

-- Add indexes to improve query performance
CREATE INDEX IF NOT EXISTS idx_three_point_estimates_task_id ON three_point_estimates(task_id);
CREATE INDEX IF NOT EXISTS idx_three_point_estimates_subtask_id ON three_point_estimates(subtask_id);
CREATE INDEX IF NOT EXISTS idx_schedule_alerts_project_id ON schedule_alerts(project_id);
CREATE INDEX IF NOT EXISTS idx_schedule_alerts_severity ON schedule_alerts(severity);
CREATE INDEX IF NOT EXISTS idx_schedule_alerts_active ON schedule_alerts(is_active);

-- Add RLS (Row Level Security) policies
ALTER TABLE three_point_estimates ENABLE ROW LEVEL SECURITY;
ALTER TABLE schedule_alerts ENABLE ROW LEVEL SECURITY;

-- RLS policies for three_point_estimates table
CREATE POLICY "Anyone can view three_point_estimates" ON three_point_estimates FOR SELECT USING (true);
CREATE POLICY "Anyone can insert three_point_estimates" ON three_point_estimates FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can update three_point_estimates" ON three_point_estimates FOR UPDATE USING (true);
CREATE POLICY "Anyone can delete three_point_estimates" ON three_point_estimates FOR DELETE USING (true);

-- RLS policies for schedule_alerts table
CREATE POLICY "Anyone can view schedule_alerts" ON schedule_alerts FOR SELECT USING (true);
CREATE POLICY "Anyone can insert schedule_alerts" ON schedule_alerts FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can update schedule_alerts" ON schedule_alerts FOR UPDATE USING (true);
CREATE POLICY "Anyone can delete schedule_alerts" ON schedule_alerts FOR DELETE USING (true);

-- Add update timestamp trigger
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_three_point_estimates_updated_at
    BEFORE UPDATE ON three_point_estimates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert some sample data (optional)
INSERT INTO three_point_estimates (task_id, optimistic, most_likely, pessimistic, expected, standard_deviation, variance, unit)
SELECT
    t.id,
    2.0,  -- Optimistic estimate: 2 hours
    4.0,  -- Most likely estimate: 4 hours
    8.0,  -- Pessimistic estimate: 8 hours
    4.33, -- Expected time: (2 + 4*4 + 8) / 6
    1.0,  -- Standard deviation: (8 - 2) / 6
    1.0,  -- Variance: 1^2
    'hours'
FROM tasks t
LIMIT 3
ON CONFLICT DO NOTHING;

INSERT INTO schedule_alerts (project_id, rule_type, severity, trigger_condition, current_value, threshold_value, message, recommended_actions)
SELECT
    p.id,
    'delay_risk',
    'medium',
    'Task completion progress below expected',
    75.0,
    80.0,
    'Project progress slightly delayed, recommend focusing on critical tasks',
    ARRAY['Check critical path', 'Reallocate resources', 'Adjust task priorities']
FROM projects p
LIMIT 2
ON CONFLICT DO NOTHING;