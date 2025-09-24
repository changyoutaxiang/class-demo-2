-- 修复认证策略 - 解决变量名冲突问题
-- 这个脚本可以安全地多次执行

-- 为所有表启用 RLS（如果还没有启用）
DO $$
BEGIN
  -- 启用主要表的 RLS
  IF EXISTS (SELECT FROM information_schema.tables t WHERE t.table_name = 'project_groups') THEN
    ALTER TABLE project_groups ENABLE ROW LEVEL SECURITY;
  END IF;

  IF EXISTS (SELECT FROM information_schema.tables t WHERE t.table_name = 'projects') THEN
    ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
  END IF;

  IF EXISTS (SELECT FROM information_schema.tables t WHERE t.table_name = 'tasks') THEN
    ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
  END IF;

  IF EXISTS (SELECT FROM information_schema.tables t WHERE t.table_name = 'subtasks') THEN
    ALTER TABLE subtasks ENABLE ROW LEVEL SECURITY;
  END IF;

  -- 启用其他可能存在的表的 RLS
  IF EXISTS (SELECT FROM information_schema.tables t WHERE t.table_name = 'subtask_dependencies') THEN
    ALTER TABLE subtask_dependencies ENABLE ROW LEVEL SECURITY;
  END IF;

  IF EXISTS (SELECT FROM information_schema.tables t WHERE t.table_name = 'tags') THEN
    ALTER TABLE tags ENABLE ROW LEVEL SECURITY;
  END IF;

  IF EXISTS (SELECT FROM information_schema.tables t WHERE t.table_name = 'attachments') THEN
    ALTER TABLE attachments ENABLE ROW LEVEL SECURITY;
  END IF;

  IF EXISTS (SELECT FROM information_schema.tables t WHERE t.table_name = 'time_entries') THEN
    ALTER TABLE time_entries ENABLE ROW LEVEL SECURITY;
  END IF;

  -- 启用记事本相关表的 RLS
  IF EXISTS (SELECT FROM information_schema.tables t WHERE t.table_name = 'notebooks') THEN
    ALTER TABLE notebooks ENABLE ROW LEVEL SECURITY;
  END IF;

  IF EXISTS (SELECT FROM information_schema.tables t WHERE t.table_name = 'notebook_versions') THEN
    ALTER TABLE notebook_versions ENABLE ROW LEVEL SECURITY;
  END IF;

  IF EXISTS (SELECT FROM information_schema.tables t WHERE t.table_name = 'project_templates') THEN
    ALTER TABLE project_templates ENABLE ROW LEVEL SECURITY;
  END IF;

EXCEPTION WHEN OTHERS THEN
  -- 忽略 RLS 已启用的错误
  RAISE NOTICE 'RLS already enabled or error occurred: %', SQLERRM;
END $$;

-- 删除所有现有策略并重新创建（确保一致性）
DO $$
DECLARE
  r RECORD;
BEGIN
  -- 删除所有现有的认证策略
  FOR r IN (
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE policyname LIKE '%authenticated users full access%'
  ) LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', r.policyname, r.schemaname, r.tablename);
    RAISE NOTICE 'Dropped existing policy: % on %', r.policyname, r.tablename;
  END LOOP;
END $$;

-- 为所有表创建统一的认证策略
DO $$
DECLARE
  target_tables TEXT[] := ARRAY[
    'project_groups', 'projects', 'tasks', 'subtasks',
    'subtask_dependencies', 'tags', 'attachments', 'time_entries',
    'notebooks', 'notebook_versions', 'project_templates'
  ];
  current_table TEXT;
BEGIN
  FOREACH current_table IN ARRAY target_tables
  LOOP
    IF EXISTS (SELECT FROM information_schema.tables t WHERE t.table_name = current_table) THEN
      -- 创建允许认证用户完全访问的策略
      EXECUTE format('
        CREATE POLICY %I
        ON %I FOR ALL
        TO authenticated
        USING (true)
        WITH CHECK (true)',
        'Allow authenticated users full access to ' || current_table,
        current_table
      );

      RAISE NOTICE 'Created policy for table: %', current_table;
    ELSE
      RAISE NOTICE 'Table does not exist: %', current_table;
    END IF;
  END LOOP;
END $$;