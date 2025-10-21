-- =====================================================
-- 阶段三：添加数据库约束
-- 功能：任务负责人必须是项目成员
-- 日期：2025-10-21
-- =====================================================

-- 1. 创建验证函数：检查任务负责人是否是项目成员
CREATE OR REPLACE FUNCTION check_task_assignee_is_project_member()
RETURNS TRIGGER AS $$
BEGIN
  -- 如果 assigned_to 为 NULL，允许（表示未分配）
  IF NEW.assigned_to IS NULL THEN
    RETURN NEW;
  END IF;

  -- 检查 assigned_to 是否是该项目的成员
  IF NOT EXISTS (
    SELECT 1
    FROM project_members
    WHERE project_id = NEW.project_id
      AND user_id = NEW.assigned_to
  ) THEN
    RAISE EXCEPTION '任务负责人必须是项目成员。用户 ID: %, 项目 ID: %',
      NEW.assigned_to, NEW.project_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 2. 创建触发器：在插入或更新任务时验证
DROP TRIGGER IF EXISTS validate_task_assignee ON tasks;
CREATE TRIGGER validate_task_assignee
  BEFORE INSERT OR UPDATE OF assigned_to, project_id
  ON tasks
  FOR EACH ROW
  EXECUTE FUNCTION check_task_assignee_is_project_member();

-- 3. 对子任务应用相同的约束
CREATE OR REPLACE FUNCTION check_subtask_assignee_is_project_member()
RETURNS TRIGGER AS $$
DECLARE
  v_project_id UUID;
BEGIN
  -- 如果 assigned_to 为 NULL，允许
  IF NEW.assigned_to IS NULL THEN
    RETURN NEW;
  END IF;

  -- 获取父任务的 project_id
  SELECT project_id INTO v_project_id
  FROM tasks
  WHERE id = NEW.task_id;

  -- 检查 assigned_to 是否是该项目的成员
  IF NOT EXISTS (
    SELECT 1
    FROM project_members
    WHERE project_id = v_project_id
      AND user_id = NEW.assigned_to
  ) THEN
    RAISE EXCEPTION '子任务负责人必须是项目成员。用户 ID: %, 项目 ID: %',
      NEW.assigned_to, v_project_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS validate_subtask_assignee ON subtasks;
CREATE TRIGGER validate_subtask_assignee
  BEFORE INSERT OR UPDATE OF assigned_to, task_id
  ON subtasks
  FOR EACH ROW
  EXECUTE FUNCTION check_subtask_assignee_is_project_member();

-- 4. 验证当前数据完整性
DO $$
DECLARE
  v_invalid_tasks INT;
  v_invalid_subtasks INT;
BEGIN
  -- 检查是否有无效的任务负责人
  SELECT COUNT(*) INTO v_invalid_tasks
  FROM tasks t
  WHERE t.assigned_to IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM project_members pm
      WHERE pm.project_id = t.project_id
        AND pm.user_id = t.assigned_to
    );

  -- 检查是否有无效的子任务负责人
  SELECT COUNT(*) INTO v_invalid_subtasks
  FROM subtasks st
  JOIN tasks t ON st.task_id = t.id
  WHERE st.assigned_to IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM project_members pm
      WHERE pm.project_id = t.project_id
        AND pm.user_id = st.assigned_to
    );

  -- 输出验证结果
  RAISE NOTICE '=== 数据完整性验证 ===';
  RAISE NOTICE '无效的任务负责人数量: %', v_invalid_tasks;
  RAISE NOTICE '无效的子任务负责人数量: %', v_invalid_subtasks;

  IF v_invalid_tasks > 0 OR v_invalid_subtasks > 0 THEN
    RAISE WARNING '发现无效数据！请先运行修复脚本再添加约束。';
  ELSE
    RAISE NOTICE '✅ 所有数据完整性检查通过！';
  END IF;
END $$;

-- 5. 说明
COMMENT ON FUNCTION check_task_assignee_is_project_member() IS
  '验证任务负责人必须是项目成员';
COMMENT ON FUNCTION check_subtask_assignee_is_project_member() IS
  '验证子任务负责人必须是项目成员（通过父任务获取项目ID）';
