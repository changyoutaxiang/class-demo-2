-- 修复关键任务外键约束，添加命名约束以避免双向关系冲突
-- 这个脚本可以安全地重复执行

-- 1. 删除可能存在的匿名外键约束
DO $$
DECLARE
  constraint_name TEXT;
BEGIN
  -- 查找 projects.key_task_id 的所有外键约束
  FOR constraint_name IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'projects'::regclass
      AND confrelid = 'tasks'::regclass
      AND contype = 'f'
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = 'projects'::regclass AND attname = 'key_task_id')]
      AND conname != 'fk_projects_key_task'
  LOOP
    EXECUTE format('ALTER TABLE projects DROP CONSTRAINT %I', constraint_name);
    RAISE NOTICE 'Dropped constraint: %', constraint_name;
  END LOOP;
END $$;

-- 2. 添加命名的外键约束（如果不存在）
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_projects_key_task'
  ) THEN
    ALTER TABLE projects
    ADD CONSTRAINT fk_projects_key_task
    FOREIGN KEY (key_task_id)
    REFERENCES tasks(id)
    ON DELETE SET NULL;

    RAISE NOTICE 'Created constraint: fk_projects_key_task';
  ELSE
    RAISE NOTICE 'Constraint fk_projects_key_task already exists';
  END IF;
END $$;
