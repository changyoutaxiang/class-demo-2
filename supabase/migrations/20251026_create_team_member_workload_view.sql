-- Migration: Create member_workload_stats view for Team page
-- Description: This view aggregates member workload statistics including projects, tasks, time entries, and efficiency metrics
-- Date: 2025-10-26
-- Related Doc: docs/人员视角页面实施方案.md

-- Drop view if exists (for rerun safety)
DROP VIEW IF EXISTS member_workload_stats;

-- Create member_workload_stats view
CREATE VIEW member_workload_stats AS
SELECT
  u.id,
  u.name,
  u.email,
  u.avatar,
  u.department,
  u.position,
  u.status,

  -- 项目统计
  COUNT(DISTINCT pm.project_id) AS project_count,
  COUNT(DISTINCT CASE WHEN p.status = 'in_progress' THEN pm.project_id END) AS active_project_count,

  -- 任务统计
  COUNT(t.id) AS total_tasks,
  COUNT(CASE WHEN t.status = 'in_progress' THEN 1 END) AS active_tasks,
  COUNT(CASE WHEN t.status = 'done' THEN 1 END) AS completed_tasks,
  COUNT(CASE WHEN t.status = 'blocked' THEN 1 END) AS blocked_tasks,
  COUNT(CASE WHEN t.due_date < CURRENT_DATE AND t.status != 'done' THEN 1 END) AS overdue_tasks,

  -- 工时统计
  COALESCE(SUM(te.duration_minutes) / 60.0, 0) AS total_hours,
  COALESCE(SUM(CASE WHEN te.start_time >= CURRENT_DATE - INTERVAL '7 days' THEN te.duration_minutes END) / 60.0, 0) AS week_hours,
  COALESCE(SUM(CASE WHEN te.start_time >= CURRENT_DATE - INTERVAL '30 days' THEN te.duration_minutes END) / 60.0, 0) AS month_hours,

  -- 效率指标
  ROUND(
    COUNT(CASE WHEN t.status = 'done' THEN 1 END)::NUMERIC * 100 /
    NULLIF(COUNT(t.id), 0),
    2
  ) AS completion_rate,

  -- 负载等级（基于任务数和工时）
  CASE
    WHEN COUNT(CASE WHEN t.status = 'in_progress' THEN 1 END) >= 10 OR
         COALESCE(SUM(CASE WHEN te.start_time >= CURRENT_DATE - INTERVAL '7 days' THEN te.duration_minutes END) / 60.0, 0) >= 40
    THEN 'heavy'
    WHEN COUNT(CASE WHEN t.status = 'in_progress' THEN 1 END) >= 5 OR
         COALESCE(SUM(CASE WHEN te.start_time >= CURRENT_DATE - INTERVAL '7 days' THEN te.duration_minutes END) / 60.0, 0) >= 20
    THEN 'medium'
    ELSE 'light'
  END AS workload_level

FROM users u
LEFT JOIN project_members pm ON u.id = pm.user_id
LEFT JOIN projects p ON pm.project_id = p.id
LEFT JOIN tasks t ON u.id = t.assigned_to
LEFT JOIN time_entries te ON t.id = te.task_id
WHERE u.status = 'active'
GROUP BY u.id, u.name, u.email, u.avatar, u.department, u.position, u.status;

-- Add comment for documentation
COMMENT ON VIEW member_workload_stats IS 'Aggregated member workload statistics for Team page. Includes project count, task stats, time entries, and workload level.';
