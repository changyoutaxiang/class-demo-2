-- 启用行级安全策略并创建认证策略
-- 这将确保只有认证用户可以访问数据，同时两个用户都能看到所有数据

-- 为 project_groups 表启用 RLS
ALTER TABLE project_groups ENABLE ROW LEVEL SECURITY;

-- 为 projects 表启用 RLS
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;

-- 为 tasks 表启用 RLS
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;

-- 为 subtasks 表启用 RLS
ALTER TABLE subtasks ENABLE ROW LEVEL SECURITY;

-- 检查是否存在其他表并启用 RLS
DO $$
BEGIN
  -- 启用其他可能存在的表的 RLS
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'subtask_dependencies') THEN
    ALTER TABLE subtask_dependencies ENABLE ROW LEVEL SECURITY;
  END IF;

  IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'tags') THEN
    ALTER TABLE tags ENABLE ROW LEVEL SECURITY;
  END IF;

  IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'attachments') THEN
    ALTER TABLE attachments ENABLE ROW LEVEL SECURITY;
  END IF;

  IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'time_entries') THEN
    ALTER TABLE time_entries ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

-- 创建策略：所有认证用户可以完全访问 project_groups
CREATE POLICY "Allow authenticated users full access to project_groups"
ON project_groups FOR ALL
TO authenticated
USING (true);

-- 创建策略：所有认证用户可以完全访问 projects
CREATE POLICY "Allow authenticated users full access to projects"
ON projects FOR ALL
TO authenticated
USING (true);

-- 创建策略：所有认证用户可以完全访问 tasks
CREATE POLICY "Allow authenticated users full access to tasks"
ON tasks FOR ALL
TO authenticated
USING (true);

-- 创建策略：所有认证用户可以完全访问 subtasks
CREATE POLICY "Allow authenticated users full access to subtasks"
ON subtasks FOR ALL
TO authenticated
USING (true);

-- 为其他可能存在的表创建策略
DO $$
BEGIN
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'subtask_dependencies') THEN
    EXECUTE 'CREATE POLICY "Allow authenticated users full access to subtask_dependencies"
             ON subtask_dependencies FOR ALL
             TO authenticated
             USING (true)';
  END IF;

  IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'tags') THEN
    EXECUTE 'CREATE POLICY "Allow authenticated users full access to tags"
             ON tags FOR ALL
             TO authenticated
             USING (true)';
  END IF;

  IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'attachments') THEN
    EXECUTE 'CREATE POLICY "Allow authenticated users full access to attachments"
             ON attachments FOR ALL
             TO authenticated
             USING (true)';
  END IF;

  IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'time_entries') THEN
    EXECUTE 'CREATE POLICY "Allow authenticated users full access to time_entries"
             ON time_entries FOR ALL
             TO authenticated
             USING (true)';
  END IF;
END $$;