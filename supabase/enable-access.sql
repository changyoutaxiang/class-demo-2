-- 为开发环境临时禁用RLS（生产环境需要配置适当的策略）
-- 注意：这只适用于个人使用的开发环境

-- 禁用所有表的RLS
ALTER TABLE project_groups DISABLE ROW LEVEL SECURITY;
ALTER TABLE projects DISABLE ROW LEVEL SECURITY;
ALTER TABLE tasks DISABLE ROW LEVEL SECURITY;
ALTER TABLE subtasks DISABLE ROW LEVEL SECURITY;
ALTER TABLE subtask_dependencies DISABLE ROW LEVEL SECURITY;
ALTER TABLE tags DISABLE ROW LEVEL SECURITY;
ALTER TABLE project_tags DISABLE ROW LEVEL SECURITY;
ALTER TABLE task_tags DISABLE ROW LEVEL SECURITY;
ALTER TABLE time_entries DISABLE ROW LEVEL SECURITY;
ALTER TABLE attachments DISABLE ROW LEVEL SECURITY;

-- 或者，如果你想启用RLS但允许所有操作（使用anon key）
-- 这种方式更安全，但需要为每个表创建策略

/*
-- 启用RLS并创建开放策略的示例
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;

-- 允许所有人读取
CREATE POLICY "Enable read access for all users" ON projects
    FOR SELECT USING (true);

-- 允许所有人插入
CREATE POLICY "Enable insert access for all users" ON projects
    FOR INSERT WITH CHECK (true);

-- 允许所有人更新
CREATE POLICY "Enable update access for all users" ON projects
    FOR UPDATE USING (true) WITH CHECK (true);

-- 允许所有人删除
CREATE POLICY "Enable delete access for all users" ON projects
    FOR DELETE USING (true);
*/