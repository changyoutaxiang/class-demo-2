-- Supabase RPC Functions for Project Management System
-- Version: 1.0
-- Date: 2025-01-21

-- ========================================
-- 1. Get Kanban Data with Optimized Query
-- ========================================
CREATE OR REPLACE FUNCTION get_kanban_data(
  p_project_id UUID,
  p_include_subtasks BOOLEAN DEFAULT true
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_result JSON;
BEGIN
  WITH task_data AS (
    SELECT
      t.*,
      COALESCE(
        JSON_AGG(
          DISTINCT jsonb_build_object(
            'id', s.id,
            'title', s.title,
            'status', s.status,
            'progress', s.progress,
            'order_index', s.order_index
          )
        ) FILTER (WHERE s.id IS NOT NULL AND p_include_subtasks = true),
        '[]'::json
      ) AS subtasks,
      COALESCE(
        JSON_AGG(
          DISTINCT jsonb_build_object(
            'id', tag.id,
            'name', tag.name,
            'color', tag.color
          )
        ) FILTER (WHERE tag.id IS NOT NULL),
        '[]'::json
      ) AS tags,
      COUNT(DISTINCT a.id) AS attachment_count,
      COALESCE(SUM(te.duration_minutes), 0) AS total_minutes
    FROM tasks t
    LEFT JOIN subtasks s ON s.task_id = t.id
    LEFT JOIN task_tags tt ON tt.task_id = t.id
    LEFT JOIN tags tag ON tag.id = tt.tag_id
    LEFT JOIN attachments a ON a.task_id = t.id
    LEFT JOIN time_entries te ON te.task_id = t.id
    WHERE t.project_id = p_project_id
    GROUP BY t.id
  ),
  column_data AS (
    SELECT
      status,
      JSON_AGG(
        jsonb_build_object(
          'id', id,
          'title', title,
          'description', description,
          'priority', priority,
          'status', status,
          'assigned_to', assigned_to,
          'due_date', due_date,
          'tags', tags,
          'subtasks', subtasks,
          'attachment_count', attachment_count,
          'total_time_hours', ROUND(total_minutes::numeric / 60, 1),
          'order_index', order_index,
          'created_at', created_at,
          'updated_at', updated_at
        ) ORDER BY order_index, created_at
      ) AS items
    FROM task_data
    GROUP BY status
  )
  SELECT JSON_BUILD_OBJECT(
    'columns', COALESCE(
      JSON_AGG(
        jsonb_build_object(
          'status', cd.status,
          'items', COALESCE(cd.items, '[]'::json)
        )
      ),
      '[]'::json
    )
  ) INTO v_result
  FROM column_data cd;

  RETURN v_result;
END;
$$;

-- ========================================
-- 2. Get Gantt Data with Dependencies
-- ========================================
CREATE OR REPLACE FUNCTION get_gantt_data(
  p_project_id UUID,
  p_start_date DATE DEFAULT NULL,
  p_end_date DATE DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_result JSON;
  v_start_date DATE;
  v_end_date DATE;
BEGIN
  -- Set default date range if not provided
  v_start_date := COALESCE(p_start_date, CURRENT_DATE - INTERVAL '30 days');
  v_end_date := COALESCE(p_end_date, CURRENT_DATE + INTERVAL '90 days');

  WITH gantt_tasks AS (
    SELECT
      t.id,
      t.title AS name,
      CASE WHEN t.is_milestone THEN 'milestone' ELSE 'task' END AS type,
      COALESCE(t.start_date, t.created_at::date) AS start_date,
      COALESCE(t.due_date, t.end_date, COALESCE(t.start_date, t.created_at::date) + INTERVAL '7 days') AS end_date,
      t.progress,
      t.priority,
      t.status,
      t.assigned_to,
      t.project_id,
      JSON_AGG(
        DISTINCT jsonb_build_object(
          'id', s.id,
          'title', s.title,
          'start_date', COALESCE(s.start_date, t.start_date, t.created_at::date),
          'end_date', COALESCE(s.due_date, s.end_date, COALESCE(s.start_date, t.start_date, t.created_at::date) + INTERVAL '3 days'),
          'status', s.status,
          'progress', s.progress,
          'dependencies', (
            SELECT JSON_AGG(sd.dependency_id)
            FROM subtask_dependencies sd
            WHERE sd.subtask_id = s.id
          )
        )
      ) FILTER (WHERE s.id IS NOT NULL) AS subtasks
    FROM tasks t
    LEFT JOIN subtasks s ON s.task_id = t.id
    WHERE t.project_id = p_project_id
      AND (t.start_date IS NULL OR t.start_date <= v_end_date)
      AND (t.due_date IS NULL OR t.due_date >= v_start_date)
    GROUP BY t.id
  )
  SELECT JSON_BUILD_OBJECT(
    'tasks', COALESCE(JSON_AGG(gantt_tasks ORDER BY priority DESC, created_at), '[]'::json),
    'date_range', JSON_BUILD_OBJECT(
      'start', v_start_date,
      'end', v_end_date
    )
  ) INTO v_result
  FROM gantt_tasks;

  RETURN v_result;
END;
$$;

-- ========================================
-- 3. Get Project Statistics
-- ========================================
CREATE OR REPLACE FUNCTION get_project_stats(
  p_project_id UUID,
  p_include_time_analysis BOOLEAN DEFAULT true
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_result JSON;
BEGIN
  WITH task_stats AS (
    SELECT
      COUNT(*) AS total_tasks,
      COUNT(*) FILTER (WHERE status = '已完成') AS completed_tasks,
      COUNT(*) FILTER (WHERE status = '进行中') AS in_progress_tasks,
      COUNT(*) FILTER (WHERE status = '阻塞中') AS blocked_tasks,
      COUNT(*) FILTER (WHERE status = '待办') AS todo_tasks,
      COUNT(*) FILTER (WHERE priority = '紧急') AS urgent_tasks,
      COUNT(*) FILTER (WHERE priority = '高') AS high_priority_tasks,
      COUNT(*) FILTER (WHERE due_date < CURRENT_DATE AND status != '已完成') AS overdue_tasks
    FROM tasks
    WHERE project_id = p_project_id
  ),
  time_stats AS (
    SELECT
      COALESCE(SUM(te.duration_minutes), 0) AS total_minutes,
      COUNT(DISTINCT te.id) AS total_entries,
      COUNT(DISTINCT te.task_id) AS tracked_tasks,
      COALESCE(AVG(te.duration_minutes), 0) AS avg_minutes_per_entry
    FROM time_entries te
    JOIN tasks t ON t.id = te.task_id
    WHERE t.project_id = p_project_id
  ),
  velocity_stats AS (
    SELECT
      DATE(updated_at) AS completion_date,
      COUNT(*) AS completed_count
    FROM tasks
    WHERE project_id = p_project_id
      AND status = '已完成'
      AND updated_at >= CURRENT_DATE - INTERVAL '30 days'
    GROUP BY DATE(updated_at)
    ORDER BY completion_date DESC
    LIMIT 30
  ),
  project_info AS (
    SELECT
      name,
      description,
      start_date,
      end_date,
      progress,
      status,
      priority,
      CASE
        WHEN end_date IS NOT NULL THEN
          EXTRACT(DAY FROM end_date - CURRENT_DATE)
        ELSE NULL
      END AS days_remaining
    FROM projects
    WHERE id = p_project_id
  )
  SELECT JSON_BUILD_OBJECT(
    'project', (SELECT ROW_TO_JSON(project_info) FROM project_info),
    'task_stats', (SELECT ROW_TO_JSON(task_stats) FROM task_stats),
    'time_tracking', CASE
      WHEN p_include_time_analysis THEN (
        SELECT JSON_BUILD_OBJECT(
          'total_hours', ROUND((total_minutes::numeric / 60), 1),
          'total_days', ROUND((total_minutes::numeric / 480), 1),
          'total_entries', total_entries,
          'tracked_tasks', tracked_tasks,
          'avg_hours_per_entry', ROUND((avg_minutes_per_entry::numeric / 60), 1)
        ) FROM time_stats
      )
      ELSE NULL
    END,
    'velocity', (
      SELECT JSON_AGG(
        JSON_BUILD_OBJECT(
          'date', completion_date,
          'count', completed_count
        ) ORDER BY completion_date
      ) FROM velocity_stats
    ),
    'calculated_at', CURRENT_TIMESTAMP
  ) INTO v_result;

  RETURN v_result;
END;
$$;

-- ========================================
-- 4. AI Project Decomposition Helper
-- ========================================
CREATE OR REPLACE FUNCTION ai_decompose_project(
  p_description TEXT,
  p_goals TEXT,
  p_duration INTERVAL DEFAULT INTERVAL '30 days'
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_result JSON;
  v_estimated_tasks INT;
  v_daily_capacity NUMERIC := 2; -- Estimated tasks per day
BEGIN
  -- Calculate estimated number of tasks based on duration
  v_estimated_tasks := GREATEST(
    5, -- Minimum 5 tasks
    LEAST(
      30, -- Maximum 30 tasks
      CEIL(EXTRACT(DAY FROM p_duration) * v_daily_capacity / 5)
    )
  );

  -- Return structured data for AI processing
  v_result := JSON_BUILD_OBJECT(
    'input', JSON_BUILD_OBJECT(
      'description', p_description,
      'goals', p_goals,
      'duration_days', EXTRACT(DAY FROM p_duration),
      'estimated_tasks', v_estimated_tasks
    ),
    'constraints', JSON_BUILD_OBJECT(
      'max_tasks', 30,
      'max_subtasks_per_task', 10,
      'max_depth', 2,
      'priority_levels', ARRAY['紧急', '高', '中', '低'],
      'status_options', ARRAY['规划中', '待办', '进行中', '已完成', '阻塞中', '搁置中']
    ),
    'template', JSON_BUILD_OBJECT(
      'tasks', JSON_BUILD_ARRAY(
        JSON_BUILD_OBJECT(
          'title', 'Task title',
          'description', 'Task description',
          'priority', '中',
          'estimated_days', 3,
          'subtasks', JSON_BUILD_ARRAY()
        )
      )
    ),
    'generated_at', CURRENT_TIMESTAMP
  );

  RETURN v_result;
END;
$$;

-- ========================================
-- 5. Batch Update Tasks Status
-- ========================================
CREATE OR REPLACE FUNCTION batch_update_tasks(
  p_task_ids UUID[],
  p_new_status VARCHAR,
  p_update_subtasks BOOLEAN DEFAULT false
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_updated_count INT;
  v_subtask_count INT := 0;
  v_affected_projects UUID[];
BEGIN
  -- Update tasks
  UPDATE tasks
  SET
    status = p_new_status,
    updated_at = CURRENT_TIMESTAMP
  WHERE id = ANY(p_task_ids)
  RETURNING project_id INTO v_affected_projects;

  GET DIAGNOSTICS v_updated_count = ROW_COUNT;

  -- Optionally update subtasks
  IF p_update_subtasks THEN
    UPDATE subtasks
    SET
      status = p_new_status,
      updated_at = CURRENT_TIMESTAMP
    WHERE task_id = ANY(p_task_ids);

    GET DIAGNOSTICS v_subtask_count = ROW_COUNT;
  END IF;

  -- Update progress for affected projects
  UPDATE projects p
  SET
    progress = (
      SELECT ROUND(
        COUNT(*) FILTER (WHERE status = '已完成')::numeric /
        NULLIF(COUNT(*), 0) * 100
      )
      FROM tasks
      WHERE project_id = p.id
    ),
    updated_at = CURRENT_TIMESTAMP
  WHERE id = ANY(v_affected_projects);

  RETURN JSON_BUILD_OBJECT(
    'success', true,
    'tasks_updated', v_updated_count,
    'subtasks_updated', v_subtask_count,
    'projects_updated', array_length(v_affected_projects, 1),
    'timestamp', CURRENT_TIMESTAMP
  );
END;
$$;

-- ========================================
-- 6. Get Task Dependencies Graph
-- ========================================
CREATE OR REPLACE FUNCTION get_dependency_graph(
  p_project_id UUID
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_result JSON;
BEGIN
  WITH dependency_data AS (
    SELECT
      s1.id AS source_id,
      s1.title AS source_title,
      s1.task_id AS source_task_id,
      t1.title AS source_task_title,
      s2.id AS target_id,
      s2.title AS target_title,
      s2.task_id AS target_task_id,
      t2.title AS target_task_title,
      sd.dependency_type
    FROM subtask_dependencies sd
    JOIN subtasks s1 ON s1.id = sd.subtask_id
    JOIN subtasks s2 ON s2.id = sd.dependency_id
    JOIN tasks t1 ON t1.id = s1.task_id
    JOIN tasks t2 ON t2.id = s2.task_id
    WHERE t1.project_id = p_project_id
  ),
  nodes AS (
    SELECT DISTINCT
      id,
      title,
      'subtask' AS node_type,
      task_id AS parent_id
    FROM (
      SELECT source_id AS id, source_title AS title, source_task_id AS task_id FROM dependency_data
      UNION
      SELECT target_id AS id, target_title AS title, target_task_id AS task_id FROM dependency_data
    ) n
  ),
  edges AS (
    SELECT
      source_id,
      target_id,
      dependency_type
    FROM dependency_data
  )
  SELECT JSON_BUILD_OBJECT(
    'nodes', COALESCE(JSON_AGG(DISTINCT nodes), '[]'::json),
    'edges', COALESCE(JSON_AGG(DISTINCT edges), '[]'::json)
  ) INTO v_result
  FROM nodes, edges;

  RETURN v_result;
END;
$$;

-- ========================================
-- 7. Calculate Project Health Score
-- ========================================
CREATE OR REPLACE FUNCTION calculate_project_health(
  p_project_id UUID
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_health_score NUMERIC;
  v_schedule_score NUMERIC;
  v_progress_score NUMERIC;
  v_velocity_score NUMERIC;
  v_blocked_score NUMERIC;
  v_result JSON;
BEGIN
  -- Calculate schedule adherence score (0-25)
  WITH schedule_data AS (
    SELECT
      p.end_date,
      p.start_date,
      p.progress,
      CURRENT_DATE - p.start_date::date AS days_elapsed,
      p.end_date::date - p.start_date::date AS total_days
    FROM projects p
    WHERE p.id = p_project_id
  )
  SELECT
    CASE
      WHEN end_date IS NULL OR start_date IS NULL THEN 25
      WHEN total_days <= 0 THEN 25
      ELSE GREATEST(0, LEAST(25,
        25 * (1 - ABS(progress - (days_elapsed::numeric / total_days * 100)) / 100)
      ))
    END INTO v_schedule_score
  FROM schedule_data;

  -- Calculate progress consistency score (0-25)
  WITH progress_data AS (
    SELECT
      COUNT(*) FILTER (WHERE status = '已完成') AS completed,
      COUNT(*) AS total
    FROM tasks
    WHERE project_id = p_project_id
  )
  SELECT
    CASE
      WHEN total = 0 THEN 25
      ELSE 25 * (completed::numeric / total)
    END INTO v_progress_score
  FROM progress_data;

  -- Calculate velocity score (0-25)
  WITH velocity_data AS (
    SELECT
      COUNT(*) AS recent_completions
    FROM tasks
    WHERE project_id = p_project_id
      AND status = '已完成'
      AND updated_at >= CURRENT_DATE - INTERVAL '7 days'
  )
  SELECT
    LEAST(25, recent_completions * 5) INTO v_velocity_score
  FROM velocity_data;

  -- Calculate blocked tasks penalty (0-25)
  WITH blocked_data AS (
    SELECT
      COUNT(*) FILTER (WHERE status = '阻塞中') AS blocked,
      COUNT(*) AS total
    FROM tasks
    WHERE project_id = p_project_id
  )
  SELECT
    CASE
      WHEN total = 0 THEN 25
      ELSE 25 * (1 - LEAST(1, blocked::numeric / total))
    END INTO v_blocked_score
  FROM blocked_data;

  -- Calculate total health score
  v_health_score := v_schedule_score + v_progress_score + v_velocity_score + v_blocked_score;

  -- Build result JSON
  v_result := JSON_BUILD_OBJECT(
    'health_score', ROUND(v_health_score),
    'health_grade', CASE
      WHEN v_health_score >= 90 THEN 'A'
      WHEN v_health_score >= 80 THEN 'B'
      WHEN v_health_score >= 70 THEN 'C'
      WHEN v_health_score >= 60 THEN 'D'
      ELSE 'F'
    END,
    'components', JSON_BUILD_OBJECT(
      'schedule_adherence', ROUND(v_schedule_score),
      'progress_consistency', ROUND(v_progress_score),
      'recent_velocity', ROUND(v_velocity_score),
      'blocked_penalty', ROUND(v_blocked_score)
    ),
    'recommendations', CASE
      WHEN v_blocked_score < 15 THEN ARRAY['优先解决阻塞任务', '分析阻塞原因']
      WHEN v_velocity_score < 15 THEN ARRAY['提高任务完成速度', '检查资源分配']
      WHEN v_schedule_score < 15 THEN ARRAY['调整项目时间线', '重新评估任务估算']
      ELSE ARRAY['保持当前进度', '继续监控']
    END,
    'calculated_at', CURRENT_TIMESTAMP
  );

  RETURN v_result;
END;
$$;

-- ========================================
-- Grant Permissions
-- ========================================
GRANT EXECUTE ON FUNCTION get_kanban_data(UUID, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION get_gantt_data(UUID, DATE, DATE) TO authenticated;
GRANT EXECUTE ON FUNCTION get_project_stats(UUID, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION ai_decompose_project(TEXT, TEXT, INTERVAL) TO authenticated;
GRANT EXECUTE ON FUNCTION batch_update_tasks(UUID[], VARCHAR, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION get_dependency_graph(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION calculate_project_health(UUID) TO authenticated;

-- ========================================
-- Create Indexes for Performance
-- ========================================
CREATE INDEX IF NOT EXISTS idx_tasks_project_status ON tasks(project_id, status);
CREATE INDEX IF NOT EXISTS idx_tasks_project_priority ON tasks(project_id, priority);
CREATE INDEX IF NOT EXISTS idx_subtasks_task_status ON subtasks(task_id, status);
CREATE INDEX IF NOT EXISTS idx_time_entries_task ON time_entries(task_id);
CREATE INDEX IF NOT EXISTS idx_task_tags_task ON task_tags(task_id);
CREATE INDEX IF NOT EXISTS idx_subtask_deps_subtask ON subtask_dependencies(subtask_id);
CREATE INDEX IF NOT EXISTS idx_subtask_deps_dependency ON subtask_dependencies(dependency_id);