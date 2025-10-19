-- ============================================================================
-- 测试 RLS 策略是否正常工作
-- ============================================================================

-- 查看当前所有 project_members 的 RLS 策略
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE tablename = 'project_members'
ORDER BY policyname;

-- 测试:直接查询 project_members (会受 RLS 限制)
-- 注意:这个查询在 SQL Editor 中以 service_role 身份执行,会绕过 RLS
-- 所以无论如何都会返回结果
SELECT
  id,
  project_id,
  user_id,
  role,
  joined_at
FROM project_members
WHERE project_id = 'a05f208d-7912-475b-bdd6-b595a9791315';

-- 测试 RLS 策略的逻辑
-- 检查当前用户 (c95e3dcf-bec0-4d56-a9e0-11e2bc17b482) 是否能通过策略
SELECT
  pm.id,
  pm.project_id,
  pm.user_id,
  pm.role,
  -- 测试策略条件
  EXISTS (
    SELECT 1 FROM project_members pm2
    WHERE pm2.project_id = pm.project_id
    AND pm2.user_id = 'c95e3dcf-bec0-4d56-a9e0-11e2bc17b482'
  ) as policy_should_allow
FROM project_members pm
WHERE pm.project_id = 'a05f208d-7912-475b-bdd6-b595a9791315';

-- 检查是否有其他冲突的策略
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  cmd,
  qual
FROM pg_policies
WHERE tablename IN ('project_members', 'users')
ORDER BY tablename, policyname;
