-- 检查 task_assignees 表的 RLS 策略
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

-- 检查 task_assignees 表是否启用了 RLS
SELECT
  schemaname,
  tablename,
  rowsecurity
FROM pg_tables
WHERE tablename = 'task_assignees';
