-- =====================================================
-- Day 11: 统计数据触发器 (修复版)
-- 创建时间: 2025-10-07
-- 说明: 添加统计字段并自动更新，避免实时计算
-- 修复: 移除 deleted_at 检查（表使用硬删除）
-- =====================================================

-- =====================================================
-- Projects 表: 添加统计字段
-- =====================================================

-- 添加任务统计字段
ALTER TABLE projects
ADD COLUMN IF NOT EXISTS task_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS completed_task_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS progress_auto DECIMAL(5,2) DEFAULT 0;

COMMENT ON COLUMN projects.task_count IS '任务总数（自动计算）';
COMMENT ON COLUMN projects.completed_task_count IS '已完成任务数（自动计算）';
COMMENT ON COLUMN projects.progress_auto IS '自动计算的进度百分比';

-- =====================================================
-- Tasks 表: 添加统计字段
-- =====================================================

-- 添加子任务统计字段
ALTER TABLE tasks
ADD COLUMN IF NOT EXISTS subtask_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS completed_subtask_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS total_time_minutes INTEGER DEFAULT 0;

COMMENT ON COLUMN tasks.subtask_count IS '子任务总数（自动计算）';
COMMENT ON COLUMN tasks.completed_subtask_count IS '已完成子任务数（自动计算）';
COMMENT ON COLUMN tasks.total_time_minutes IS '累计工时（分钟，自动计算）';

-- =====================================================
-- 触发器函数: 更新项目统计
-- =====================================================

CREATE OR REPLACE FUNCTION update_project_statistics()
RETURNS TRIGGER AS $$
BEGIN
  -- 更新项目的任务统计（tasks 表使用硬删除，无需检查 deleted_at）
  UPDATE projects
  SET
    task_count = (
      SELECT COUNT(*)
      FROM tasks
      WHERE project_id = NEW.project_id
    ),
    completed_task_count = (
      SELECT COUNT(*)
      FROM tasks
      WHERE project_id = NEW.project_id
        AND status = 'done'
    ),
    progress_auto = CASE
      WHEN (SELECT COUNT(*) FROM tasks WHERE project_id = NEW.project_id) > 0
      THEN (
        SELECT ROUND(
          (COUNT(*) FILTER (WHERE status = 'done')::DECIMAL /
           COUNT(*)::DECIMAL) * 100,
          2
        )
        FROM tasks
        WHERE project_id = NEW.project_id
      )
      ELSE 0
    END,
    updated_at = NOW()
  WHERE id = NEW.project_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION update_project_statistics() IS '自动更新项目的任务统计数据';

-- =====================================================
-- 触发器函数: 更新任务统计
-- =====================================================

CREATE OR REPLACE FUNCTION update_task_statistics()
RETURNS TRIGGER AS $$
BEGIN
  -- 更新任务的子任务统计（subtasks 表使用硬删除，无需检查 deleted_at）
  UPDATE tasks
  SET
    subtask_count = (
      SELECT COUNT(*)
      FROM subtasks
      WHERE task_id = NEW.task_id
    ),
    completed_subtask_count = (
      SELECT COUNT(*)
      FROM subtasks
      WHERE task_id = NEW.task_id
        AND status = 'done'
    ),
    updated_at = NOW()
  WHERE id = NEW.task_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION update_task_statistics() IS '自动更新任务的子任务统计数据';

-- =====================================================
-- 触发器函数: 更新任务工时统计
-- =====================================================

CREATE OR REPLACE FUNCTION update_task_time_statistics()
RETURNS TRIGGER AS $$
BEGIN
  -- 更新任务的累计工时
  UPDATE tasks
  SET
    total_time_minutes = (
      SELECT COALESCE(SUM(duration_minutes), 0)
      FROM time_entries
      WHERE task_id = NEW.task_id
    ),
    updated_at = NOW()
  WHERE id = NEW.task_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION update_task_time_statistics() IS '自动更新任务的累计工时';

-- =====================================================
-- 创建触发器: Tasks → Projects
-- =====================================================

-- 任务创建时更新项目统计
DROP TRIGGER IF EXISTS trigger_task_insert_update_project ON tasks;
CREATE TRIGGER trigger_task_insert_update_project
AFTER INSERT ON tasks
FOR EACH ROW
EXECUTE FUNCTION update_project_statistics();

-- 任务更新时更新项目统计
DROP TRIGGER IF EXISTS trigger_task_update_update_project ON tasks;
CREATE TRIGGER trigger_task_update_update_project
AFTER UPDATE OF status ON tasks
FOR EACH ROW
WHEN (OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION update_project_statistics();

-- 任务删除时更新项目统计
DROP TRIGGER IF EXISTS trigger_task_delete_update_project ON tasks;
CREATE TRIGGER trigger_task_delete_update_project
AFTER DELETE ON tasks
FOR EACH ROW
EXECUTE FUNCTION update_project_statistics();

-- =====================================================
-- 创建触发器: Subtasks → Tasks
-- =====================================================

-- 子任务创建时更新任务统计
DROP TRIGGER IF EXISTS trigger_subtask_insert_update_task ON subtasks;
CREATE TRIGGER trigger_subtask_insert_update_task
AFTER INSERT ON subtasks
FOR EACH ROW
EXECUTE FUNCTION update_task_statistics();

-- 子任务更新时更新任务统计
DROP TRIGGER IF EXISTS trigger_subtask_update_update_task ON subtasks;
CREATE TRIGGER trigger_subtask_update_update_task
AFTER UPDATE OF status ON subtasks
FOR EACH ROW
WHEN (OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION update_task_statistics();

-- 子任务删除时更新任务统计
DROP TRIGGER IF EXISTS trigger_subtask_delete_update_task ON subtasks;
CREATE TRIGGER trigger_subtask_delete_update_task
AFTER DELETE ON subtasks
FOR EACH ROW
EXECUTE FUNCTION update_task_statistics();

-- =====================================================
-- 创建触发器: Time Entries → Tasks
-- =====================================================

-- 工时记录创建时更新任务统计
DROP TRIGGER IF EXISTS trigger_time_entry_insert_update_task ON time_entries;
CREATE TRIGGER trigger_time_entry_insert_update_task
AFTER INSERT ON time_entries
FOR EACH ROW
EXECUTE FUNCTION update_task_time_statistics();

-- 工时记录更新时更新任务统计
DROP TRIGGER IF EXISTS trigger_time_entry_update_update_task ON time_entries;
CREATE TRIGGER trigger_time_entry_update_update_task
AFTER UPDATE OF duration_minutes ON time_entries
FOR EACH ROW
WHEN (OLD.duration_minutes IS DISTINCT FROM NEW.duration_minutes)
EXECUTE FUNCTION update_task_time_statistics();

-- 工时记录删除时更新任务统计
DROP TRIGGER IF EXISTS trigger_time_entry_delete_update_task ON time_entries;
CREATE TRIGGER trigger_time_entry_delete_update_task
AFTER DELETE ON time_entries
FOR EACH ROW
EXECUTE FUNCTION update_task_time_statistics();

-- =====================================================
-- 初始化现有数据的统计字段
-- =====================================================

-- 更新所有项目的统计数据
UPDATE projects p
SET
  task_count = (
    SELECT COUNT(*)
    FROM tasks t
    WHERE t.project_id = p.id
  ),
  completed_task_count = (
    SELECT COUNT(*)
    FROM tasks t
    WHERE t.project_id = p.id
      AND t.status = 'done'
  ),
  progress_auto = CASE
    WHEN (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) > 0
    THEN (
      SELECT ROUND(
        (COUNT(*) FILTER (WHERE t.status = 'done')::DECIMAL /
         COUNT(*)::DECIMAL) * 100,
        2
      )
      FROM tasks t
      WHERE t.project_id = p.id
    )
    ELSE 0
  END;

-- 更新所有任务的统计数据
UPDATE tasks t
SET
  subtask_count = (
    SELECT COUNT(*)
    FROM subtasks s
    WHERE s.task_id = t.id
  ),
  completed_subtask_count = (
    SELECT COUNT(*)
    FROM subtasks s
    WHERE s.task_id = t.id
      AND s.status = 'done'
  ),
  total_time_minutes = (
    SELECT COALESCE(SUM(te.duration_minutes), 0)
    FROM time_entries te
    WHERE te.task_id = t.id
  );

-- =====================================================
-- 性能监控视图
-- =====================================================

-- 创建项目统计视图（用于验证）
CREATE OR REPLACE VIEW v_project_statistics AS
SELECT
  p.id AS project_id,
  p.name AS project_name,
  p.task_count AS cached_task_count,
  COUNT(t.id) AS actual_task_count,
  p.completed_task_count AS cached_completed_count,
  COUNT(t.id) FILTER (WHERE t.status = 'done') AS actual_completed_count,
  p.progress_auto AS cached_progress,
  CASE
    WHEN COUNT(t.id) > 0
    THEN ROUND(
      (COUNT(t.id) FILTER (WHERE t.status = 'done')::DECIMAL /
       COUNT(t.id)::DECIMAL) * 100,
      2
    )
    ELSE 0
  END AS actual_progress
FROM projects p
LEFT JOIN tasks t ON t.project_id = p.id
GROUP BY p.id, p.name, p.task_count, p.completed_task_count, p.progress_auto;

COMMENT ON VIEW v_project_statistics IS '项目统计数据验证视图，用于检查缓存准确性';

-- =====================================================
-- 执行成功提示
-- =====================================================

DO $$
BEGIN
    RAISE NOTICE '========================================';
    RAISE NOTICE '✓ 统计触发器创建完成';
    RAISE NOTICE '✓ 已添加统计字段到 projects 和 tasks 表';
    RAISE NOTICE '✓ 已初始化现有数据的统计值';
    RAISE NOTICE '✓ 已创建验证视图 v_project_statistics';
    RAISE NOTICE '========================================';
END $$;

-- 使用验证视图检查数据准确性:
-- SELECT * FROM v_project_statistics
-- WHERE cached_task_count != actual_task_count
--    OR cached_completed_count != actual_completed_count
--    OR ABS(cached_progress - actual_progress) > 0.01;
