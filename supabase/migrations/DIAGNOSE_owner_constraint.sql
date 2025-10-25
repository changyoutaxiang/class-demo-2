-- ============================================================================
-- 诊断：检查所有可能阻止 owner 更新的约束
-- ============================================================================

-- 1. 检查触发器
SELECT '=== 触发器检查 ===' AS section;
SELECT
  trigger_name,
  event_manipulation,
  action_statement
FROM information_schema.triggers
WHERE event_object_table = 'project_members'
  AND trigger_name LIKE '%owner%';

-- 2. 检查约束
SELECT '=== 约束检查 ===' AS section;
SELECT
  constraint_name,
  constraint_type
FROM information_schema.table_constraints
WHERE table_name = 'project_members'
  AND constraint_name LIKE '%owner%';

-- 3. 检查函数
SELECT '=== 函数检查 ===' AS section;
SELECT
  routine_name,
  routine_type
FROM information_schema.routines
WHERE routine_name LIKE '%owner%'
  AND routine_schema = 'public';

-- 4. 检查 RLS 策略
SELECT '=== RLS 策略检查 ===' AS section;
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual
FROM pg_policies
WHERE tablename = 'project_members'
ORDER BY policyname;

-- 5. 测试更新操作
SELECT '=== 测试更新 ===' AS section;
-- 先查询现有数据
SELECT
  id,
  project_id,
  user_id,
  role
FROM project_members
WHERE role = 'owner'
LIMIT 5;
