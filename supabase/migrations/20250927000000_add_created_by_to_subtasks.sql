-- ========================================
-- 为 subtasks 表添加用户关联字段
-- 创建日期: 2025-09-27
-- 目的：记录子任务的创建者和所有者，与 projects 和 tasks 保持一致
-- ========================================

-- 为 subtasks 表添加 user_id 字段（所有者）
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'subtasks' AND column_name = 'user_id'
    ) THEN
        ALTER TABLE subtasks ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;
        RAISE NOTICE '✓ 添加了 user_id 字段到 subtasks 表';
    ELSE
        RAISE NOTICE '⊙ subtasks.user_id 字段已存在';
    END IF;
END $$;

-- 为 subtasks 表添加 created_by 字段（创建者）
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'subtasks' AND column_name = 'created_by'
    ) THEN
        ALTER TABLE subtasks ADD COLUMN created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;
        RAISE NOTICE '✓ 添加了 created_by 字段到 subtasks 表';
    ELSE
        RAISE NOTICE '⊙ subtasks.created_by 字段已存在';
    END IF;
END $$;

-- 创建索引以提高查询性能
CREATE INDEX IF NOT EXISTS idx_subtasks_user_id ON subtasks(user_id);
CREATE INDEX IF NOT EXISTS idx_subtasks_created_by ON subtasks(created_by);

-- 创建视图，包含子任务和创建者信息
CREATE OR REPLACE VIEW subtasks_with_creator AS
SELECT
  s.*,
  u.email as creator_email,
  COALESCE(u.raw_user_meta_data->>'name', SPLIT_PART(u.email, '@', 1)) as creator_name,
  owner_user.email as owner_email,
  COALESCE(owner_user.raw_user_meta_data->>'name', SPLIT_PART(owner_user.email, '@', 1)) as owner_name
FROM subtasks s
LEFT JOIN auth.users u ON s.created_by = u.id
LEFT JOIN auth.users owner_user ON s.user_id = owner_user.id;

-- 授予查询权限
GRANT SELECT ON subtasks_with_creator TO authenticated;
GRANT SELECT ON subtasks_with_creator TO anon;

-- 说明：
-- 1. user_id: 子任务所有者/负责人的 UUID
-- 2. created_by: 子任务创建者的 UUID
-- 3. ON DELETE SET NULL：如果用户被删除，字段设为 NULL（保留数据）
-- 4. 对于已存在的子任务数据，这些字段将为 NULL
-- 5. 与 projects 和 tasks 表的字段结构保持一致