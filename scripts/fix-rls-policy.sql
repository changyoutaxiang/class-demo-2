-- ============================================================================
-- 修复 project_members 表的 RLS 策略
-- 问题: 原策略有复杂的子查询,可能导致性能问题或循环依赖
-- 解决: 简化策略,直接检查 auth.uid()
-- ============================================================================

-- 删除旧策略
DROP POLICY IF EXISTS "project_members_view_list" ON project_members;

-- 创建新的简化策略
-- 逻辑: 如果当前用户的 auth.uid() 在该项目的成员中,则可以查看所有成员
CREATE POLICY "project_members_view_list"
  ON project_members FOR SELECT
  TO authenticated
  USING (
    -- 方式1: 直接检查当前用户是否是项目成员 (user_id 直接匹配 auth.uid())
    EXISTS (
      SELECT 1 FROM project_members pm
      WHERE pm.project_id = project_members.project_id
      AND (
        pm.user_id = auth.uid()                    -- 直接匹配 (推荐)
        OR pm.user_id::text = auth.uid()::text     -- 字符串匹配 (兼容)
      )
    )
  );

-- 验证策略是否创建成功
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
AND policyname = 'project_members_view_list';
