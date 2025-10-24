-- 数据库视图清理 - 移除 blocked_tasks 字段
-- 配合前端统计视图优化（方向A-3）
--
-- 背景：
-- - blocked_tasks 字段已从前端类型定义和组件中移除
-- - 需要同步清理数据库视图，避免返回无用字段
-- - 优化查询性能，减少不必要的计算

-- 1. 重建 v_task_stats 视图（移除 blocked_tasks）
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
    COALESCE(SUM(t.estimated_hours), 0) as total_estimated_hours,
    COALESCE(SUM(t.actual_hours), 0) as total_actual_hours,
    COUNT(t.id) FILTER (WHERE t.due_date < CURRENT_DATE AND t.status != 'done') as overdue_tasks
FROM projects p
LEFT JOIN tasks t ON t.project_id = p.id
GROUP BY p.id, p.name, p.project_group_id, p.created_by;

COMMENT ON VIEW v_task_stats IS '任务统计视图 - 按项目聚合任务状态（已移除 blocked_tasks）';

-- 2. 重建 v_resource_workload 视图（移除 blocked_tasks）
DROP VIEW IF EXISTS v_resource_workload CASCADE;

CREATE OR REPLACE VIEW v_resource_workload AS
SELECT
    p.created_by as user_id,
    COALESCE(t.owner, '未分配') as owner_name,
    COUNT(DISTINCT p.id) as project_count,
    COUNT(t.id) as total_tasks,
    COUNT(t.id) FILTER (WHERE t.status = 'in_progress') as active_tasks,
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

COMMENT ON VIEW v_resource_workload IS '资源负载视图 - 按负责人聚合工作负载（已移除 blocked_tasks）';

-- 3. 更新 get_resource_stats 函数（如果存在）
-- 确保返回的数据结构与前端 ResourceWorkload 类型一致
DROP FUNCTION IF EXISTS get_resource_stats(UUID);

CREATE OR REPLACE FUNCTION get_resource_stats(p_user_id UUID)
RETURNS TABLE (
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
        END as workload_level
    FROM v_resource_workload vw
    WHERE vw.user_id = p_user_id
    ORDER BY vw.active_tasks DESC, vw.total_tasks DESC;
END;
$$;

COMMENT ON FUNCTION get_resource_stats IS '获取资源负载统计 - 按负责人聚合（已移除 blocked_tasks）';

-- 4. 验证视图是否正常工作
-- 测试查询（注释掉，仅供参考）
-- SELECT * FROM v_task_stats LIMIT 1;
-- SELECT * FROM v_resource_workload LIMIT 1;
