-- 只添加 SELECT 策略 (最重要的,先解决查询问题)
DROP POLICY IF EXISTS "task_assignees_select" ON task_assignees;

CREATE POLICY "task_assignees_select"
  ON task_assignees FOR SELECT
  TO authenticated
  USING (true);

-- 验证
SELECT policyname, cmd FROM pg_policies
WHERE tablename = 'task_assignees'
AND policyname = 'task_assignees_select';
