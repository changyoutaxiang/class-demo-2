-- ============================================================================
-- 临时创建一个完全开放的 RLS 策略来测试
-- 注意:这只是测试用,不要在生产环境长期使用!
-- ============================================================================

-- 删除旧策略
DROP POLICY IF EXISTS "project_members_view_list" ON project_members;

-- 创建一个完全开放的策略(允许所有认证用户查看)
CREATE POLICY "project_members_view_list"
  ON project_members FOR SELECT
  TO authenticated
  USING (true); -- 临时允许所有查询

-- 验证策略
SELECT
  schemaname,
  tablename,
  policyname,
  qual
FROM pg_policies
WHERE tablename = 'project_members'
AND policyname = 'project_members_view_list';

-- 如果这个策略能让 API 工作,说明问题确实在 RLS 策略逻辑
-- 如果还是不行,说明问题在其他地方
