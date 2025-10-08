-- ========================================
-- 为 notebooks 表添加 user_id 和 created_by 字段
-- 创建日期: 2025-09-27
-- 目的：修复笔记本数据无法查询的问题
-- ========================================

-- 为 notebooks 表添加 user_id 字段（用于RLS策略）
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'notebooks' AND column_name = 'user_id'
    ) THEN
        ALTER TABLE notebooks ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
        RAISE NOTICE '✓ 添加了 user_id 字段到 notebooks 表';
    ELSE
        RAISE NOTICE '⊙ notebooks.user_id 字段已存在';
    END IF;
END $$;

-- 为 notebooks 表添加 created_by 字段（记录创建者）
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'notebooks' AND column_name = 'created_by'
    ) THEN
        ALTER TABLE notebooks ADD COLUMN created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;
        RAISE NOTICE '✓ 添加了 created_by 字段到 notebooks 表';
    ELSE
        RAISE NOTICE '⊙ notebooks.created_by 字段已存在';
    END IF;
END $$;

-- 为已存在的笔记数据填充user_id（使用当前第一个用户的ID）
DO $$
DECLARE
    first_user_id UUID;
BEGIN
    -- 获取第一个用户ID
    SELECT id INTO first_user_id FROM auth.users ORDER BY created_at LIMIT 1;

    IF first_user_id IS NOT NULL THEN
        -- 更新所有user_id为NULL的记录
        UPDATE notebooks
        SET user_id = first_user_id,
            created_by = first_user_id
        WHERE user_id IS NULL;

        RAISE NOTICE '✓ 已为 % 条现有笔记填充user_id', (SELECT COUNT(*) FROM notebooks WHERE user_id = first_user_id);
    ELSE
        RAISE NOTICE '⚠ 未找到用户，跳过数据填充';
    END IF;
END $$;

-- 创建索引以提高查询性能
CREATE INDEX IF NOT EXISTS idx_notebooks_user_id ON notebooks(user_id);
CREATE INDEX IF NOT EXISTS idx_notebooks_created_by ON notebooks(created_by);

-- 删除旧的通用RLS策略
DROP POLICY IF EXISTS "允许所有用户查看notebooks" ON notebooks;
DROP POLICY IF EXISTS "允许所有用户创建notebooks" ON notebooks;
DROP POLICY IF EXISTS "允许所有用户更新notebooks" ON notebooks;
DROP POLICY IF EXISTS "允许所有用户删除notebooks" ON notebooks;
DROP POLICY IF EXISTS "notebooks_policy" ON notebooks;

-- 创建新的基于用户的RLS策略
CREATE POLICY "用户可以查看自己的笔记"
    ON notebooks FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "用户可以创建自己的笔记"
    ON notebooks FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "用户可以更新自己的笔记"
    ON notebooks FOR UPDATE
    USING (auth.uid() = user_id);

CREATE POLICY "用户可以删除自己的笔记"
    ON notebooks FOR DELETE
    USING (auth.uid() = user_id);

-- 创建视图，包含笔记和创建者信息
CREATE OR REPLACE VIEW notebooks_with_creator AS
SELECT
  n.*,
  u.email as creator_email,
  COALESCE(u.raw_user_meta_data->>'name', SPLIT_PART(u.email, '@', 1)) as creator_name,
  p.name as project_name,
  t.name as task_name
FROM notebooks n
LEFT JOIN auth.users u ON n.created_by = u.id
LEFT JOIN projects p ON n.project_id = p.id
LEFT JOIN tasks t ON n.task_id = t.id;

-- 授予查询权限
GRANT SELECT ON notebooks_with_creator TO authenticated;
GRANT SELECT ON notebooks_with_creator TO anon;

-- 说明：
-- 1. user_id 字段用于RLS策略，关联到 Supabase Auth 的 users 表
-- 2. created_by 字段记录创建者，ON DELETE SET NULL（保留数据）
-- 3. 已存在的笔记会自动关联到第一个用户
-- 4. 新的RLS策略确保用户只能访问自己的笔记