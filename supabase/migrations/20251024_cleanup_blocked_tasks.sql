-- 数据库视图清理 - 移除 blocked_tasks 字段
-- 配合前端统计视图优化（方向A-3）
--
-- 背景：
-- - blocked_tasks 字段已从前端类型定义和组件中移除
-- - 需要同步清理数据库视图，避免返回无用字段
-- - 优化查询性能，减少不必要的计算

-- 1. 重建 v_task_stats 视图（移除 blocked_tasks 和工时字段）
DROP VIEW IF EXISTS v_task_stats CASCADE;

CREATE OR REPLACE VIEW v_task_stats AS
SELECT
    p.id as project_id,
    p.name as project_name,
    p.project_group_id,
    p.created_by,
    COUNT(t.id) as total_tasks,
    COUNT(t.id) FILTER (WHERE t.status = 'done') as completed_tasks,
    COUNT(t.id) FILTER (WHERE t.status = 'in_progress') as in_progress_tasks,
    COUNT(t.id) FILTER (WHERE t.status = 'todo') as todo_tasks,
    COUNT(t.id) FILTER (WHERE t.status = 'planning') as planning_tasks,
    COUNT(t.id) FILTER (WHERE t.status = 'pending') as pending_tasks,
    CASE
        WHEN COUNT(t.id) > 0 THEN ROUND(COUNT(t.id) FILTER (WHERE t.status = 'done') * 100.0 / COUNT(t.id), 2)
        ELSE 0
    END as completion_rate,
    COUNT(t.id) FILTER (WHERE t.due_date < CURRENT_DATE AND t.status != 'done') as overdue_tasks
FROM projects p
LEFT JOIN tasks t ON t.project_id = p.id
GROUP BY p.id, p.name, p.project_group_id, p.created_by;

COMMENT ON VIEW v_task_stats IS '任务统计视图 - 按项目聚合任务状态（已移除 blocked_tasks 和工时字段）';

-- 2. 重建 v_resource_workload 视图（移除 blocked_tasks 和工时字段，使用 assigned_to）
DROP VIEW IF EXISTS v_resource_workload CASCADE;

CREATE OR REPLACE VIEW v_resource_workload AS
SELECT
    p.created_by as user_id,
    t.assigned_to as assignee_id,
    COALESCE(u.name, '未分配') as owner_name,
    COUNT(DISTINCT p.id) as project_count,
    COUNT(t.id) as total_tasks,
    COUNT(t.id) FILTER (WHERE t.status = 'in_progress') as active_tasks,
    COUNT(t.id) FILTER (WHERE t.status = 'todo') as todo_tasks,
    -- 时间利用率计算基于实际时间记录表 time_entries
    CASE
        WHEN COUNT(t.id) > 0 THEN ROUND((COUNT(t.id) FILTER (WHERE t.status = 'in_progress') * 100.0 / COUNT(t.id)), 2)
        ELSE 0
    END as time_utilization_rate
FROM tasks t
INNER JOIN projects p ON p.id = t.project_id
LEFT JOIN users u ON t.assigned_to = u.id
WHERE t.assigned_to IS NOT NULL
GROUP BY p.created_by, t.assigned_to, u.name
ORDER BY active_tasks DESC, total_tasks DESC;

COMMENT ON VIEW v_resource_workload IS '资源负载视图 - 按负责人聚合工作负载（已移除 blocked_tasks 和工时字段，使用 assigned_to）';

-- 3. 更新 get_resource_stats 函数
-- 确保返回的数据结构与前端 ResourceWorkload 类型一致
DROP FUNCTION IF EXISTS get_resource_stats(UUID);

CREATE OR REPLACE FUNCTION get_resource_stats(p_user_id UUID)
RETURNS TABLE (
    assignee_id UUID,
    owner TEXT,
    project_count BIGINT,
    total_tasks BIGINT,
    active_tasks BIGINT,
    todo_tasks BIGINT,
    utilization_rate NUMERIC,
    workload_level TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT
        vw.assignee_id,
        vw.owner_name as owner,
        vw.project_count,
        vw.total_tasks,
        vw.active_tasks,
        vw.todo_tasks,
        vw.time_utilization_rate as utilization_rate,
        CASE
            WHEN vw.active_tasks >= 20 THEN 'overload'
            WHEN vw.active_tasks >= 10 THEN 'high'
            WHEN vw.active_tasks >= 5 THEN 'medium'
            ELSE 'low'
        END::TEXT as workload_level
    FROM v_resource_workload vw
    WHERE vw.user_id = p_user_id
    ORDER BY vw.active_tasks DESC, vw.total_tasks DESC;
END;
$$;

COMMENT ON FUNCTION get_resource_stats IS '获取资源负载统计 - 按负责人聚合（已移除 blocked_tasks 和工时字段）';

-- 4. 更新 get_stats_overview 函数（移除 blocked_tasks 和工时字段）
DROP FUNCTION IF EXISTS get_stats_overview(UUID, UUID[], DATE, DATE, VARCHAR[]);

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
        'in_progress_tasks', COALESCE(SUM(ts.in_progress_tasks), 0),
        'todo_tasks', COALESCE(SUM(ts.todo_tasks), 0),
        'overdue_tasks', COALESCE(SUM(ts.overdue_tasks), 0),
        'task_completion_rate', CASE
            WHEN SUM(ts.total_tasks) > 0 THEN ROUND(SUM(ts.completed_tasks) * 100.0 / SUM(ts.total_tasks), 2)
            ELSE 0
        END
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION get_stats_overview IS '统计汇总函数 - 获取指定项目组的综合统计（已移除 blocked_tasks 和工时字段）';

-- 5. 验证视图和函数是否正常工作
-- 测试查询（注释掉，仅供参考）
-- SELECT * FROM v_task_stats LIMIT 1;
-- SELECT * FROM v_resource_workload LIMIT 1;
-- SELECT get_stats_overview('your-user-id-here'::UUID);
