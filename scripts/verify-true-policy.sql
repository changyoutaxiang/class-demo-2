-- 验证完全开放的策略是否还在工作
DROP POLICY IF EXISTS "project_members_view_list" ON project_members;

CREATE POLICY "project_members_view_list"
  ON project_members FOR SELECT
  TO authenticated
  USING (true);

-- 验证
SELECT policyname, qual FROM pg_policies
WHERE tablename = 'project_members'
AND policyname = 'project_members_view_list';
