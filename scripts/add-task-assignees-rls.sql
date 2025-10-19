-- ============================================================================
-- 为 task_assignees 表添加 RLS 策略
-- 使用与 project_members 相同的简单策略
-- ============================================================================

-- 清除可能存在的旧策略
DROP POLICY IF EXISTS "task_assignees_select" ON task_assignees;
DROP POLICY IF EXISTS "task_assignees_insert" ON task_assignees;
DROP POLICY IF EXISTS "task_assignees_update" ON task_assignees;
DROP POLICY IF EXISTS "task_assignees_delete" ON task_assignees;

-- SELECT: 允许所有认证用户查询 (应用层做权限检查)
CREATE POLICY "task_assignees_select"
  ON task_assignees FOR SELECT
  TO authenticated
  USING (true);

-- INSERT: 允许所有认证用户插入 (应用层做权限检查)
CREATE POLICY "task_assignees_insert"
  ON task_assignees FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- UPDATE: 允许所有认证用户更新 (应用层做权限检查)
CREATE POLICY "task_assignees_update"
  ON task_assignees FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- DELETE: 允许所有认证用户删除 (应用层做权限检查)
CREATE POLICY "task_assignees_delete"
  ON task_assignees FOR DELETE
  TO authenticated
  USING (true);

-- 验证策略
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  cmd,
  qual
FROM pg_policies
WHERE tablename = 'task_assignees'
ORDER BY policyname;
