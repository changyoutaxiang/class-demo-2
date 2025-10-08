-- ========================================
-- 添加创建者字段到 projects 和 tasks 表
-- 创建日期: 2025-09-26
-- 目的：记录项目和任务的创建者
-- ========================================

-- 为 projects 表添加 created_by 字段
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'projects' AND column_name = 'created_by'
    ) THEN
        ALTER TABLE projects ADD COLUMN created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;
        RAISE NOTICE '✓ 添加了 created_by 字段到 projects 表';
    ELSE
        RAISE NOTICE '⊙ projects.created_by 字段已存在';
    END IF;
END $$;

-- 为 tasks 表添加 created_by 字段
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'tasks' AND column_name = 'created_by'
    ) THEN
        ALTER TABLE tasks ADD COLUMN created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;
        RAISE NOTICE '✓ 添加了 created_by 字段到 tasks 表';
    ELSE
        RAISE NOTICE '⊙ tasks.created_by 字段已存在';
    END IF;
END $$;

-- 创建索引以提高查询性能
CREATE INDEX IF NOT EXISTS idx_projects_created_by ON projects(created_by);
CREATE INDEX IF NOT EXISTS idx_tasks_created_by ON tasks(created_by);

-- 创建视图，包含项目和创建者信息
CREATE OR REPLACE VIEW projects_with_creator AS
SELECT
  p.*,
  u.email as creator_email,
  COALESCE(u.raw_user_meta_data->>'name', SPLIT_PART(u.email, '@', 1)) as creator_name
FROM projects p
LEFT JOIN auth.users u ON p.created_by = u.id;

-- 创建视图，包含任务和创建者信息
CREATE OR REPLACE VIEW tasks_with_creator AS
SELECT
  t.*,
  u.email as creator_email,
  COALESCE(u.raw_user_meta_data->>'name', SPLIT_PART(u.email, '@', 1)) as creator_name
FROM tasks t
LEFT JOIN auth.users u ON t.created_by = u.id;

-- 授予查询权限
GRANT SELECT ON projects_with_creator TO authenticated;
GRANT SELECT ON projects_with_creator TO anon;
GRANT SELECT ON tasks_with_creator TO authenticated;
GRANT SELECT ON tasks_with_creator TO anon;

-- 说明：
-- 1. created_by 字段存储创建者的 UUID，关联到 Supabase Auth 的 users 表
-- 2. ON DELETE SET NULL：如果用户被删除，created_by 设为 NULL（保留数据）
-- 3. 对于已存在的数据，created_by 将为 NULL，需要在应用层面设置默认值
-- 4. get_user_email 函数可以在查询时将 UUID 转换为用户邮箱