-- ============================================================================
-- 简化 project_members RLS 策略
-- 移除复杂的子查询,直接匹配 auth.uid()
-- ============================================================================

-- 删除旧策略
DROP POLICY IF EXISTS "project_members_view_list" ON project_members;

-- 创建新的简化策略
CREATE POLICY "project_members_view_list"
  ON project_members FOR SELECT
  TO authenticated
  USING (
    -- 直接检查:当前用户是否是这个项目的成员
    EXISTS (
      SELECT 1 FROM project_members pm
      WHERE pm.project_id = project_members.project_id
      AND (
        pm.user_id = auth.uid()              -- 标准匹配
        OR pm.user_id::text = auth.uid()::text  -- 类型转换匹配(兼容)
      )
    )
  );

-- 验证策略
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  cmd,
  qual
FROM pg_policies
WHERE tablename = 'project_members'
AND policyname = 'project_members_view_list';

-- 测试查询 (使用当前用户的 auth.uid())
-- 这个查询应该能返回结果
SELECT
  pm.id,
  pm.project_id,
  pm.user_id,
  pm.role,
  auth.uid() as current_user_id,
  (pm.user_id = auth.uid()) as direct_match,
  (pm.user_id::text = auth.uid()::text) as text_match
FROM project_members pm
WHERE pm.project_id = 'a05f208d-7912-475b-bdd6-b595a9791315'
LIMIT 5;
