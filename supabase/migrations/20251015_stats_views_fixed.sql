-- 统计视图开发 - 数据库迁移 (修复版)
-- 修复: project_groups 表没有 created_by 字段的问题
-- 解决方案: 通过 projects 表来过滤用户数据

-- 删除旧版本(如果存在)
DROP VIEW IF EXISTS v_project_stats CASCADE;
DROP VIEW IF EXISTS v_task_stats CASCADE;
DROP VIEW IF EXISTS v_resource_workload CASCADE;
DROP VIEW IF EXISTS v_risk_projects CASCADE;
DROP VIEW IF EXISTS v_project_trends CASCADE;
DROP FUNCTION IF EXISTS get_stats_overview CASCADE;
DROP FUNCTION IF EXISTS get_resource_stats CASCADE;
DROP FUNCTION IF EXISTS get_risk_projects CASCADE;

-- 1. 项目统计视图 - 按项目组聚合关键指标
CREATE OR REPLACE VIEW v_project_stats AS
SELECT
    pg.id as project_group_id,
    pg.name as project_group_name,
    -- 通过项目来确定该项目组属于哪个用户
    p_sample.created_by,
    COUNT(p.id) as total_projects,
    COUNT(p.id) FILTER (WHERE p.status = 'in_progress') as active_projects,
    COUNT(p.id) FILTER (WHERE p.status = 'completed') as completed_projects,
    COUNT(p.id) FILTER (WHERE p.status = 'planning') as planning_projects,
    COUNT(p.id) FILTER (WHERE p.status = 'archived') as archived_projects,
    ROUND(AVG(p.progress_percentage), 2) as avg_progress,
    COUNT(p.id) FILTER (WHERE p.estimated_end_date < CURRENT_DATE AND p.status != 'completed') as overdue_projects,
    COUNT(p.id) FILTER (WHERE p.priority = 'urgent') as urgent_projects,
    COUNT(p.id) FILTER (WHERE p.priority = 'high') as high_priority_projects
FROM project_groups pg
LEFT JOIN projects p ON p.project_group_id = pg.id
-- 获取该项目组的一个项目样本来确定所属用户
LEFT JOIN LATERAL (
    SELECT created_by
    FROM projects
    WHERE project_group_id = pg.id
    LIMIT 1
) p_sample ON true
GROUP BY pg.id, pg.name, p_sample.created_by
ORDER BY pg.display_order;

-- 2. 任务统计视图 - 按项目聚合任务状态
CREATE OR REPLACE VIEW v_task_stats AS
SELECT
    p.id as project_id,
    p.name as project_name,
    p.project_group_id,
    p.created_by,
    COUNT(t.id) as total_tasks,
    COUNT(t.id) FILTER (WHERE t.status = 'done') as completed_tasks,
    COUNT(t.id) FILTER (WHERE t.status = 'in_progress') as in_progress_tasks,
    COUNT(t.id) FILTER (WHERE t.status = 'blocked') as blocked_tasks,
    COUNT(t.id) FILTER (WHERE t.status = 'todo') as todo_tasks,
    COUNT(t.id) FILTER (WHERE t.status = 'planning') as planning_tasks,
    COUNT(t.id) FILTER (WHERE t.status = 'pending') as pending_tasks,
    CASE
        WHEN COUNT(t.id) > 0 THEN ROUND(COUNT(t.id) FILTER (WHERE t.status = 'done') * 100.0 / COUNT(t.id), 2)
        ELSE 0
    END as completion_rate,
    COALESCE(SUM(t.estimated_hours), 0) as total_estimated_hours,
    COALESCE(SUM(t.actual_hours), 0) as total_actual_hours,
    COUNT(t.id) FILTER (WHERE t.due_date < CURRENT_DATE AND t.status != 'done') as overdue_tasks
FROM projects p
LEFT JOIN tasks t ON t.project_id = p.id
GROUP BY p.id, p.name, p.project_group_id, p.created_by;

-- 3. 资源负载视图 - 按负责人聚合工作负载
CREATE OR REPLACE VIEW v_resource_workload AS
SELECT
    p.created_by as user_id,
    COALESCE(t.owner, '未分配') as owner_name,
    COUNT(DISTINCT p.id) as project_count,
    COUNT(t.id) as total_tasks,
    COUNT(t.id) FILTER (WHERE t.status = 'in_progress') as active_tasks,
    COUNT(t.id) FILTER (WHERE t.status = 'blocked') as blocked_tasks,
    COUNT(t.id) FILTER (WHERE t.status = 'todo') as todo_tasks,
    COALESCE(SUM(t.estimated_hours), 0) as total_estimated_hours,
    COALESCE(SUM(t.actual_hours), 0) as total_actual_hours,
    CASE
        WHEN SUM(t.estimated_hours) > 0
        THEN ROUND(SUM(t.actual_hours) * 100.0 / SUM(t.estimated_hours), 2)
        ELSE 0
    END as time_utilization_rate
FROM tasks t
INNER JOIN projects p ON p.id = t.project_id
WHERE t.owner IS NOT NULL AND t.owner != ''
GROUP BY p.created_by, t.owner
ORDER BY active_tasks DESC, total_tasks DESC;

-- 4. 风险项目视图 - 识别高风险和阻塞项目 (优化版)
CREATE OR REPLACE VIEW v_risk_projects AS
WITH risk_scores AS (
  SELECT
    p.id,
    p.name,
    p.project_group_id,
    p.created_by,
    pg.name as project_group_name,
    p.status,
    p.priority,
    p.progress_percentage,
    p.estimated_end_date,
    ts.blocked_tasks,
    ts.overdue_tasks,
    ts.completion_rate,
    -- 风险评分计算 (0-100)
    (
      CASE WHEN p.priority = 'urgent' THEN 30 WHEN p.priority = 'high' THEN 20 ELSE 10 END +
      CASE WHEN p.estimated_end_date < CURRENT_DATE AND p.status != 'completed' THEN 25 ELSE 0 END +
      CASE WHEN COALESCE(ts.blocked_tasks, 0) > 0 THEN 20 ELSE 0 END +
      CASE WHEN COALESCE(ts.overdue_tasks, 0) > 2 THEN 15 WHEN COALESCE(ts.overdue_tasks, 0) > 0 THEN 10 ELSE 0 END +
      CASE WHEN p.progress_percentage < 30 AND p.status = 'in_progress' THEN 10 ELSE 0 END
    ) as risk_score
  FROM projects p
  LEFT JOIN project_groups pg ON pg.id = p.project_group_id
  LEFT JOIN v_task_stats ts ON ts.project_id = p.id
  WHERE p.status IN ('planning', 'in_progress')
)
SELECT
  *,
  CASE
    WHEN risk_score >= 60 THEN 'critical'
    WHEN risk_score >= 40 THEN 'high'
    WHEN risk_score >= 20 THEN 'medium'
    ELSE 'low'
  END as risk_level
FROM risk_scores
ORDER BY risk_score DESC;

-- 5. 时间趋势视图 - 项目创建和完成趋势 (最近30天)
CREATE OR REPLACE VIEW v_project_trends AS
SELECT
    created_by as user_id,
    date_trunc('day', created_at)::date as date,
    COUNT(*) FILTER (WHERE status = 'planning') as new_projects,
    COUNT(*) FILTER (WHERE status = 'completed' AND actual_end_date::date = date_trunc('day', created_at)::date) as completed_projects,
    COUNT(*) FILTER (WHERE status = 'archived') as archived_projects
FROM projects
WHERE created_at >= CURRENT_DATE - INTERVAL '30 days'
GROUP BY created_by, date_trunc('day', created_at)::date
ORDER BY date DESC;

-- 6. 统计汇总函数 - 获取指定项目组的综合统计
CREATE OR REPLACE FUNCTION get_stats_overview(
    p_user_id UUID,
    p_project_group_ids UUID[] DEFAULT NULL,
    p_from_date DATE DEFAULT NULL,
    p_to_date DATE DEFAULT NULL,
    p_status VARCHAR[] DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    result JSON;
BEGIN
    -- 如果未指定日期范围,默认最近30天
    IF p_from_date IS NULL THEN
        p_from_date := CURRENT_DATE - INTERVAL '30 days';
    END IF;
    IF p_to_date IS NULL THEN
        p_to_date := CURRENT_DATE;
    END IF;

    SELECT json_build_object(
        'total_projects', COUNT(p.id),
        'active_projects', COUNT(p.id) FILTER (WHERE p.status = 'in_progress'),
        'completed_projects', COUNT(p.id) FILTER (WHERE p.status = 'completed'),
        'planning_projects', COUNT(p.id) FILTER (WHERE p.status = 'planning'),
        'archived_projects', COUNT(p.id) FILTER (WHERE p.status = 'archived'),
        'avg_progress', COALESCE(ROUND(AVG(p.progress_percentage), 2), 0),
        'overdue_projects', COUNT(p.id) FILTER (WHERE p.estimated_end_date < CURRENT_DATE AND p.status != 'completed'),
        'high_risk_projects', COUNT(p.id) FILTER (WHERE p.id IN (
            SELECT id FROM v_risk_projects
            WHERE created_by = p_user_id
            AND risk_level IN ('high', 'critical')
        )),
        'total_tasks', COALESCE(SUM(ts.total_tasks), 0),
        'completed_tasks', COALESCE(SUM(ts.completed_tasks), 0),
        'blocked_tasks', COALESCE(SUM(ts.blocked_tasks), 0),
        'task_completion_rate', CASE
            WHEN SUM(ts.total_tasks) > 0 THEN ROUND(SUM(ts.completed_tasks) * 100.0 / SUM(ts.total_tasks), 2)
            ELSE 0
        END,
        'total_estimated_hours', COALESCE(SUM(ts.total_estimated_hours), 0),
        'total_actual_hours', COALESCE(SUM(ts.total_actual_hours), 0)
    ) INTO result
    FROM projects p
    LEFT JOIN v_task_stats ts ON ts.project_id = p.id
    WHERE
        p.created_by = p_user_id
        AND (p_project_group_ids IS NULL OR p.project_group_id = ANY(p_project_group_ids))
        AND p.created_at::date BETWEEN p_from_date AND p_to_date
        AND (p_status IS NULL OR p.status = ANY(p_status));

    RETURN result;
END;
$$ LANGUAGE plpgsql;

-- 7. 资源统计函数 - 获取资源负载详情
CREATE OR REPLACE FUNCTION get_resource_stats(
    p_user_id UUID
)
RETURNS JSON AS $$
DECLARE
    result JSON;
BEGIN
    SELECT json_agg(
        json_build_object(
            'owner', owner_name,
            'project_count', project_count,
            'total_tasks', total_tasks,
            'active_tasks', active_tasks,
            'blocked_tasks', blocked_tasks,
            'todo_tasks', todo_tasks,
            'estimated_hours', total_estimated_hours,
            'actual_hours', total_actual_hours,
            'utilization_rate', time_utilization_rate,
            'workload_level', CASE
                WHEN active_tasks > 10 THEN 'overload'
                WHEN active_tasks > 5 THEN 'high'
                WHEN active_tasks > 2 THEN 'medium'
                ELSE 'low'
            END
        )
    ) INTO result
    FROM v_resource_workload
    WHERE user_id = p_user_id;

    RETURN COALESCE(result, '[]'::json);
END;
$$ LANGUAGE plpgsql;

-- 8. 风险项目函数 - 获取高风险项目列表
CREATE OR REPLACE FUNCTION get_risk_projects(
    p_user_id UUID,
    p_project_group_ids UUID[] DEFAULT NULL,
    p_min_risk_level VARCHAR DEFAULT 'medium'
)
RETURNS JSON AS $$
DECLARE
    result JSON;
    min_score INTEGER;
BEGIN
    -- 根据风险等级确定最小分数
    min_score := CASE
        WHEN p_min_risk_level = 'critical' THEN 60
        WHEN p_min_risk_level = 'high' THEN 40
        WHEN p_min_risk_level = 'medium' THEN 20
        ELSE 0
    END;

    SELECT json_agg(
        json_build_object(
            'id', id,
            'name', name,
            'project_group_id', project_group_id,
            'project_group_name', project_group_name,
            'status', status,
            'priority', priority,
            'progress', progress_percentage,
            'estimated_end_date', estimated_end_date,
            'blocked_tasks', blocked_tasks,
            'overdue_tasks', overdue_tasks,
            'completion_rate', completion_rate,
            'risk_score', risk_score,
            'risk_level', risk_level
        )
    ) INTO result
    FROM v_risk_projects
    WHERE
        created_by = p_user_id
        AND (p_project_group_ids IS NULL OR project_group_id = ANY(p_project_group_ids))
        AND risk_score >= min_score
    ORDER BY risk_score DESC;

    RETURN COALESCE(result, '[]'::json);
END;
$$ LANGUAGE plpgsql;

-- 添加性能索引
CREATE INDEX IF NOT EXISTS idx_projects_status_created_by
ON projects(status, created_by);

CREATE INDEX IF NOT EXISTS idx_tasks_owner_status
ON tasks(owner, status) WHERE owner IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_projects_created_at
ON projects(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_projects_progress
ON projects(progress_percentage);

CREATE INDEX IF NOT EXISTS idx_projects_estimated_end_date
ON projects(estimated_end_date) WHERE estimated_end_date IS NOT NULL;

-- 添加注释
COMMENT ON VIEW v_project_stats IS '项目统计视图 - 按项目组聚合关键指标';
COMMENT ON VIEW v_task_stats IS '任务统计视图 - 按项目聚合任务状态';
COMMENT ON VIEW v_resource_workload IS '资源负载视图 - 按负责人聚合工作负载';
COMMENT ON VIEW v_risk_projects IS '风险项目视图 - 识别高风险和阻塞项目';
COMMENT ON VIEW v_project_trends IS '时间趋势视图 - 项目创建和完成趋势';
COMMENT ON FUNCTION get_stats_overview IS '统计汇总函数 - 获取指定项目组的综合统计';
COMMENT ON FUNCTION get_resource_stats IS '资源统计函数 - 获取资源负载详情';
COMMENT ON FUNCTION get_risk_projects IS '风险项目函数 - 获取高风险项目列表';
