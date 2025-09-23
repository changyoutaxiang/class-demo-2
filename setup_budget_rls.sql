-- 启用 project_budgets 表的 RLS
ALTER TABLE project_budgets ENABLE ROW LEVEL SECURITY;

-- 删除现有策略（如果存在）
DROP POLICY IF EXISTS "Enable read access for all users" ON project_budgets;
DROP POLICY IF EXISTS "Enable insert for all users" ON project_budgets;
DROP POLICY IF EXISTS "Enable update for all users" ON project_budgets;
DROP POLICY IF EXISTS "Enable delete for all users" ON project_budgets;

-- 创建新的策略（暂时允许所有操作，用于开发）
-- 读取策略：所有人都可以读取
CREATE POLICY "Enable read access for all users"
ON project_budgets FOR SELECT
USING (true);

-- 插入策略：所有人都可以插入
CREATE POLICY "Enable insert for all users"
ON project_budgets FOR INSERT
WITH CHECK (true);

-- 更新策略：所有人都可以更新
CREATE POLICY "Enable update for all users"
ON project_budgets FOR UPDATE
USING (true)
WITH CHECK (true);

-- 删除策略：所有人都可以删除
CREATE POLICY "Enable delete for all users"
ON project_budgets FOR DELETE
USING (true);

-- 注意：在生产环境中，应该使用更严格的策略，例如：
-- USING (auth.uid() = user_id) 或类似的用户验证