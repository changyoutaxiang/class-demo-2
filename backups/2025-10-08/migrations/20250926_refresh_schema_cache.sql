-- 刷新Supabase schema缓存
-- 确保projects表有所有必需的字段

-- 首先检查并添加缺失的字段
DO $$
BEGIN
    -- 确保user_id字段存在
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'projects' AND column_name = 'user_id'
    ) THEN
        ALTER TABLE projects ADD COLUMN user_id UUID NOT NULL;
        ALTER TABLE projects ADD CONSTRAINT fk_projects_user
            FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
        CREATE INDEX idx_projects_user_id ON projects(user_id);
    END IF;

    -- 确保project_group_id字段存在
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'projects' AND column_name = 'project_group_id'
    ) THEN
        ALTER TABLE projects ADD COLUMN project_group_id UUID NOT NULL;
        ALTER TABLE projects ADD CONSTRAINT fk_projects_project_group
            FOREIGN KEY (project_group_id) REFERENCES project_groups(id) ON DELETE CASCADE;
        CREATE INDEX idx_projects_project_group_id ON projects(project_group_id);
    END IF;

    -- 确保ai_conversation_id字段存在
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'projects' AND column_name = 'ai_conversation_id'
    ) THEN
        ALTER TABLE projects ADD COLUMN ai_conversation_id UUID DEFAULT NULL;
        ALTER TABLE projects ADD CONSTRAINT fk_projects_ai_conversation
            FOREIGN KEY (ai_conversation_id) REFERENCES ai_conversations(id) ON DELETE SET NULL;
        CREATE INDEX idx_projects_ai_conversation_id ON projects(ai_conversation_id);
    END IF;

    -- 确保ai_generated字段存在
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'projects' AND column_name = 'ai_generated'
    ) THEN
        ALTER TABLE projects ADD COLUMN ai_generated BOOLEAN DEFAULT FALSE;
        CREATE INDEX idx_projects_ai_generated ON projects(ai_generated);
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