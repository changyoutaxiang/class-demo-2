-- 修复 v_risk_projects 视图的 GROUP BY 问题
-- 删除旧视图并重新创建

DROP VIEW IF EXISTS v_risk_projects CASCADE;

CREATE OR REPLACE VIEW v_risk_projects AS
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
  COALESCE(ts.blocked_tasks, 0) as blocked_tasks,
  COALESCE(ts.overdue_tasks, 0) as overdue_tasks,
  COALESCE(ts.completion_rate, 0) as completion_rate,
  -- 风险评分计算 (0-100)
  (
    CASE WHEN p.priority = 'urgent' THEN 30 WHEN p.priority = 'high' THEN 20 ELSE 10 END +
    CASE WHEN p.estimated_end_date < CURRENT_DATE AND p.status != 'completed' THEN 25 ELSE 0 END +
    CASE WHEN COALESCE(ts.blocked_tasks, 0) > 0 THEN 20 ELSE 0 END +
    CASE WHEN COALESCE(ts.overdue_tasks, 0) > 2 THEN 15 WHEN COALESCE(ts.overdue_tasks, 0) > 0 THEN 10 ELSE 0 END +
    CASE WHEN p.progress_percentage < 30 AND p.status = 'in_progress' THEN 10 ELSE 0 END
  ) as risk_score,
  -- 风险等级
  CASE
    WHEN (
      CASE WHEN p.priority = 'urgent' THEN 30 WHEN p.priority = 'high' THEN 20 ELSE 10 END +
      CASE WHEN p.estimated_end_date < CURRENT_DATE AND p.status != 'completed' THEN 25 ELSE 0 END +
      CASE WHEN COALESCE(ts.blocked_tasks, 0) > 0 THEN 20 ELSE 0 END +
      CASE WHEN COALESCE(ts.overdue_tasks, 0) > 2 THEN 15 WHEN COALESCE(ts.overdue_tasks, 0) > 0 THEN 10 ELSE 0 END +
      CASE WHEN p.progress_percentage < 30 AND p.status = 'in_progress' THEN 10 ELSE 0 END
    ) >= 60 THEN 'critical'
    WHEN (
      CASE WHEN p.priority = 'urgent' THEN 30 WHEN p.priority = 'high' THEN 20 ELSE 10 END +
      CASE WHEN p.estimated_end_date < CURRENT_DATE AND p.status != 'completed' THEN 25 ELSE 0 END +
      CASE WHEN COALESCE(ts.blocked_tasks, 0) > 0 THEN 20 ELSE 0 END +
      CASE WHEN COALESCE(ts.overdue_tasks, 0) > 2 THEN 15 WHEN COALESCE(ts.overdue_tasks, 0) > 0 THEN 10 ELSE 0 END +
      CASE WHEN p.progress_percentage < 30 AND p.status = 'in_progress' THEN 10 ELSE 0 END
    ) >= 40 THEN 'high'
    WHEN (
      CASE WHEN p.priority = 'urgent' THEN 30 WHEN p.priority = 'high' THEN 20 ELSE 10 END +
      CASE WHEN p.estimated_end_date < CURRENT_DATE AND p.status != 'completed' THEN 25 ELSE 0 END +
      CASE WHEN COALESCE(ts.blocked_tasks, 0) > 0 THEN 20 ELSE 0 END +
      CASE WHEN COALESCE(ts.overdue_tasks, 0) > 2 THEN 15 WHEN COALESCE(ts.overdue_tasks, 0) > 0 THEN 10 ELSE 0 END +
      CASE WHEN p.progress_percentage < 30 AND p.status = 'in_progress' THEN 10 ELSE 0 END
    ) >= 20 THEN 'medium'
    ELSE 'low'
  END as risk_level
FROM projects p
LEFT JOIN project_groups pg ON pg.id = p.project_group_id
LEFT JOIN v_task_stats ts ON ts.project_id = p.id
WHERE p.status IN ('planning', 'in_progress')
ORDER BY risk_score DESC;
