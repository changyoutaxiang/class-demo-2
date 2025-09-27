-- 修复tasks表的schema问题
-- 添加user_id字段

DO $$
BEGIN
    -- 确保tasks表的user_id字段存在
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'tasks' AND column_name = 'user_id'
    ) THEN
        -- 添加为可空字段
        ALTER TABLE tasks ADD COLUMN user_id UUID;

        -- 填充现有数据（使用第一个用户）
        UPDATE tasks
        SET user_id = (SELECT id FROM auth.users LIMIT 1)
        WHERE user_id IS NULL;

        -- 设置为NOT NULL
        ALTER TABLE tasks ALTER COLUMN user_id SET NOT NULL;

        -- 添加外键约束
        ALTER TABLE tasks ADD CONSTRAINT fk_tasks_user
            FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

        -- 添加索引
        CREATE INDEX idx_tasks_user_id ON tasks(user_id);

        RAISE NOTICE 'Added user_id column to tasks table';
    ELSE
        RAISE NOTICE 'user_id column already exists in tasks table';
    END IF;
END $$;

-- 查看tasks表的所有字段（用于验证）
SELECT
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_name = 'tasks'
ORDER BY ordinal_position;