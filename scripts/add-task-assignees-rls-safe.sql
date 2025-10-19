-- ============================================================================
-- 为 task_assignees 表添加 RLS 策略 (安全版本,避免死锁)
-- ============================================================================

-- 步骤 1: 添加 SELECT 策略
DROP POLICY IF EXISTS "task_assignees_select" ON task_assignees;
CREATE POLICY "task_assignees_select"
  ON task_assignees FOR SELECT
  TO authenticated
  USING (true);

-- 验证 SELECT 策略
SELECT 'SELECT 策略已创建' as status;

-- 步骤 2: 添加 INSERT 策略
DROP POLICY IF EXISTS "task_assignees_insert" ON task_assignees;
CREATE POLICY "task_assignees_insert"
  ON task_assignees FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- 验证 INSERT 策略
SELECT 'INSERT 策略已创建' as status;

-- 步骤 3: 添加 UPDATE 策略
DROP POLICY IF EXISTS "task_assignees_update" ON task_assignees;
CREATE POLICY "task_assignees_update"
  ON task_assignees FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- 验证 UPDATE 策略
SELECT 'UPDATE 策略已创建' as status;

-- 步骤 4: 添加 DELETE 策略
DROP POLICY IF EXISTS "task_assignees_delete" ON task_assignees;
CREATE POLICY "task_assignees_delete"
  ON task_assignees FOR DELETE
  TO authenticated
  USING (true);

-- 验证 DELETE 策略
SELECT 'DELETE 策略已创建' as status;

-- 最终验证所有策略
SELECT
  policyname,
  cmd,
  qual
FROM pg_policies
WHERE tablename = 'task_assignees'
ORDER BY policyname;
