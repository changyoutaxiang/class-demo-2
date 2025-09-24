-- 修复notebook_versions表的RLS策略问题
-- 当前策略太严格，阻止了版本记录的创建

-- 1. 检查当前的RLS策略
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE tablename = 'notebook_versions';

-- 2. 删除可能存在的限制性策略
DROP POLICY IF EXISTS "允许所有用户创建notebook_versions" ON notebook_versions;

-- 3. 重新创建更宽松的策略
CREATE POLICY "允许所有用户创建notebook_versions" ON notebook_versions
  FOR INSERT WITH CHECK (true);

CREATE POLICY "允许所有用户更新notebook_versions" ON notebook_versions
  FOR UPDATE USING (true);

CREATE POLICY "允许所有用户删除notebook_versions" ON notebook_versions
  FOR DELETE USING (true);

-- 4. 验证策略
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE tablename = 'notebook_versions';