-- 修复projects表的schema问题
-- 处理已有数据的情况

-- 首先检查user_id字段是否存在
DO $$
BEGIN
    -- 如果user_id字段不存在，先添加为可空字段
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'projects' AND column_name = 'user_id'
    ) THEN
        -- 添加为可空字段
        ALTER TABLE projects ADD COLUMN user_id UUID;

        -- 如果projects表中有数据，需要先填充user_id
        -- 这里假设所有现有项目都属于第一个用户
        UPDATE projects
        SET user_id = (SELECT id FROM auth.users LIMIT 1)
        WHERE user_id IS NULL;

        -- 现在可以设置为NOT NULL
        ALTER TABLE projects ALTER COLUMN user_id SET NOT NULL;

        -- 添加外键约束
        ALTER TABLE projects ADD CONSTRAINT fk_projects_user
            FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

        -- 添加索引
        CREATE INDEX idx_projects_user_id ON projects(user_id);

        RAISE NOTICE 'Added user_id column to projects table';
    ELSE
        RAISE NOTICE 'user_id column already exists';
    END IF;

    -- 确保project_group_id字段存在
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'projects' AND column_name = 'project_group_id'
    ) THEN
        ALTER TABLE projects ADD COLUMN project_group_id UUID;

        -- 填充现有数据（使用第一个项目组）
        UPDATE projects
        SET project_group_id = (SELECT id FROM project_groups LIMIT 1)
        WHERE project_group_id IS NULL;

        ALTER TABLE projects ALTER COLUMN project_group_id SET NOT NULL;

        ALTER TABLE projects ADD CONSTRAINT fk_projects_project_group
            FOREIGN KEY (project_group_id) REFERENCES project_groups(id) ON DELETE CASCADE;

        CREATE INDEX idx_projects_project_group_id ON projects(project_group_id);

        RAISE NOTICE 'Added project_group_id column to projects table';
    ELSE
        RAISE NOTICE 'project_group_id column already exists';
    END IF;

    -- 确保ai_conversation_id字段存在（可空）
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'projects' AND column_name = 'ai_conversation_id'
    ) THEN
        ALTER TABLE projects ADD COLUMN ai_conversation_id UUID DEFAULT NULL;

        ALTER TABLE projects ADD CONSTRAINT fk_projects_ai_conversation
            FOREIGN KEY (ai_conversation_id) REFERENCES ai_conversations(id) ON DELETE SET NULL;

        CREATE INDEX idx_projects_ai_conversation_id ON projects(ai_conversation_id);

        RAISE NOTICE 'Added ai_conversation_id column to projects table';
    ELSE
        RAISE NOTICE 'ai_conversation_id column already exists';
    END IF;

    -- 确保ai_generated字段存在（可空）
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'projects' AND column_name = 'ai_generated'
    ) THEN
        ALTER TABLE projects ADD COLUMN ai_generated BOOLEAN DEFAULT FALSE;

        -- 填充现有数据为false
        UPDATE projects SET ai_generated = FALSE WHERE ai_generated IS NULL;

        CREATE INDEX idx_projects_ai_generated ON projects(ai_generated);

        RAISE NOTICE 'Added ai_generated column to projects table';
    ELSE
        RAISE NOTICE 'ai_generated column already exists';
    END IF;
END $$;

-- 刷新PostgREST schema缓存
NOTIFY pgrst, 'reload schema';

-- 查看projects表的所有字段（用于验证）
SELECT
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_name = 'projects'
ORDER BY ordinal_position;