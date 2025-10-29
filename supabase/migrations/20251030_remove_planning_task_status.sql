-- ================================================================
-- 移除任务的 planning 状态，精简为三栏看板
-- ================================================================
--
-- 修改内容：
--   1. 数据迁移：将所有 planning 任务转为 todo
--   2. 约束修改：更新 CHECK 约束，移除 planning
--   3. 默认值修改：将默认状态从 planning 改为 todo
--   4. 函数修改：更新 get_project_task_stats 函数
--
-- 执行日期：2025-10-30
-- 分支：feature/remove-planning-task-status
--
-- ================================================================

BEGIN;

-- ================================================================
-- 第一步：数据迁移（将所有 planning 任务转为 todo）
-- ================================================================

-- 1.1 更新 tasks 表
UPDATE tasks
SET status = 'todo'
WHERE status = 'planning';

-- 1.2 更新 subtasks 表（如果有 planning 状态的子任务）
UPDATE subtasks
SET status = 'todo'
WHERE status = 'planning';

-- 验证：检查是否还有 planning 状态的记录
DO $$
DECLARE
  planning_task_count INT;
  planning_subtask_count INT;
BEGIN
  SELECT COUNT(*) INTO planning_task_count FROM tasks WHERE status = 'planning';
  SELECT COUNT(*) INTO planning_subtask_count FROM subtasks WHERE status = 'planning';

  IF planning_task_count > 0 THEN
    RAISE EXCEPTION '❌ tasks 表中仍有 % 条 planning 状态的记录未转换', planning_task_count;
  END IF;

  IF planning_subtask_count > 0 THEN
    RAISE EXCEPTION '❌ subtasks 表中仍有 % 条 planning 状态的记录未转换', planning_subtask_count;
  END IF;

  RAISE NOTICE '✅ 数据迁移完成：所有 planning 任务已转换为 todo';
END $$;


-- ================================================================
-- 第二步：修改表约束和默认值
-- ================================================================

-- 2.1 删除旧的 CHECK 约束（tasks 表）
ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_status_check;

-- 2.2 添加新的 CHECK 约束（移除 planning）
ALTER TABLE tasks
ADD CONSTRAINT tasks_status_check
CHECK (status IN ('todo', 'in_progress', 'done', 'blocked', 'pending'));

-- 2.3 修改默认值（从 planning 改为 todo）
ALTER TABLE tasks
ALTER COLUMN status SET DEFAULT 'todo';

-- 2.4 更新 subtasks 表的约束（如果存在）
ALTER TABLE subtasks DROP CONSTRAINT IF EXISTS subtasks_status_check;
ALTER TABLE subtasks
ADD CONSTRAINT subtasks_status_check
CHECK (status IN ('todo', 'in_progress', 'done', 'blocked', 'pending'));

ALTER TABLE subtasks
ALTER COLUMN status SET DEFAULT 'todo';

-- 2.5 更新表注释
COMMENT ON COLUMN tasks.status IS '任务状态：todo（待办）、in_progress（进行中）、done（已完成）、blocked（阻塞中）、pending（待定）';
COMMENT ON COLUMN subtasks.status IS '子任务状态：todo（待办）、in_progress（进行中）、done（已完成）、blocked（阻塞中）、pending（待定）';


-- ================================================================
-- 第三步：修改 get_project_task_stats 函数
-- ================================================================

-- 3.1 重新创建函数（修改 active_tasks 的计算逻辑）
CREATE OR REPLACE FUNCTION get_project_task_stats(project_ids uuid[])
RETURNS TABLE (
  project_id uuid,
  total_tasks bigint,
  completed_tasks bigint,
  active_tasks bigint,
  allocated_budget numeric
)
LANGUAGE sql
STABLE
AS $$
  -- ✅ active_tasks 现在统计所有任务（不再排除 planning）
  SELECT
    p.id AS project_id,
    COALESCE(COUNT(t.id), 0)::bigint AS total_tasks,
    COALESCE(COUNT(t.id) FILTER (WHERE t.status = 'done'), 0)::bigint AS completed_tasks,
    COALESCE(COUNT(t.id), 0)::bigint AS active_tasks,  -- 修改：统计所有任务
    COALESCE(SUM(t.estimated_cost), 0) AS allocated_budget
  FROM unnest(project_ids) AS p(id)
  LEFT JOIN tasks t ON t.project_id = p.id
  GROUP BY p.id;
$$;

-- 3.2 更新函数注释
COMMENT ON FUNCTION get_project_task_stats(uuid[]) IS
'批量计算多个项目的任务统计数据（总任务数、完成数、活跃数、预算）
注意：active_tasks 现在统计所有任务，不再排除 planning 状态（该状态已移除）';


-- ================================================================
-- 第四步：添加说明注释（统计视图中的 planning_tasks 字段）
-- ================================================================

-- ⚠️ 注意：多个统计视图中包含 planning_tasks 字段
-- 由于这些视图可能被多处引用，暂不强制删除该字段，避免破坏现有功能
-- 但该字段在数据迁移后将始终返回 0

COMMENT ON VIEW v_task_stats IS
'任务统计视图
注意：planning_tasks 字段已废弃（任务状态已移除 planning），该字段将始终返回 0';


-- ================================================================
-- 第五步：验证修改结果
-- ================================================================

DO $$
DECLARE
  task_constraint_exists BOOLEAN;
  subtask_constraint_exists BOOLEAN;
BEGIN
  -- 验证 tasks 表约束
  SELECT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'tasks_status_check'
    AND conrelid = 'tasks'::regclass
  ) INTO task_constraint_exists;

  -- 验证 subtasks 表约束
  SELECT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'subtasks_status_check'
    AND conrelid = 'subtasks'::regclass
  ) INTO subtask_constraint_exists;

  IF NOT task_constraint_exists THEN
    RAISE EXCEPTION '❌ tasks 表的状态约束未成功创建';
  END IF;

  IF NOT subtask_constraint_exists THEN
    RAISE EXCEPTION '❌ subtasks 表的状态约束未成功创建';
  END IF;

  RAISE NOTICE '✅ 所有约束验证通过';
END $$;


-- ================================================================
-- 第六步：测试插入（确保 planning 状态被拒绝）
-- ================================================================

DO $$
DECLARE
  test_insert_failed BOOLEAN := FALSE;
BEGIN
  -- 尝试插入 planning 状态任务，应该失败
  BEGIN
    INSERT INTO tasks (name, status, project_id, created_by, user_id)
    VALUES ('测试任务', 'planning', '00000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-000000000000');
  EXCEPTION
    WHEN check_violation THEN
      test_insert_failed := TRUE;
      RAISE NOTICE '✅ 约束测试通过：planning 状态被正确拒绝';
  END;

  IF NOT test_insert_failed THEN
    RAISE EXCEPTION '❌ 约束测试失败：planning 状态未被拒绝';
  END IF;
END $$;


-- ================================================================
-- 迁移完成
-- ================================================================

COMMIT;

-- 输出迁移完成信息
DO $$
BEGIN
  RAISE NOTICE '
================================================================
🎉 迁移成功完成！
================================================================
✅ 数据迁移：所有 planning 任务已转为 todo
✅ 约束修改：CHECK 约束已更新，planning 状态已移除
✅ 默认值：新任务默认状态为 todo
✅ 函数更新：get_project_task_stats 已更新
✅ 约束测试：planning 状态插入被正确拒绝

⚠️  下一步操作：
1. 在前端代码中移除所有 planning 状态的引用
2. 重新生成 TypeScript 类型文件：
   npx supabase gen types typescript --project-id <your-project-id> > lib/supabase/database.types.ts
3. 测试看板页面、任务创建、项目卡片等功能
================================================================
';
END $$;
