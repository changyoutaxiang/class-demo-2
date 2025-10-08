-- =====================================================
-- Day 11: 性能优化索引 (修复版)
-- 创建时间: 2025-10-07
-- 说明: 添加缺失的数据库索引以优化查询性能
-- 注意: 只为存在的字段创建索引，使用安全检查
-- =====================================================

-- =====================================================
-- Projects 表索引
-- =====================================================

-- 项目组查询索引
CREATE INDEX IF NOT EXISTS idx_projects_group_id
ON projects(project_group_id);

-- 状态筛选索引
CREATE INDEX IF NOT EXISTS idx_projects_status
ON projects(status);

-- 优先级筛选索引
CREATE INDEX IF NOT EXISTS idx_projects_priority
ON projects(priority);

-- 时间排序索引（降序）
CREATE INDEX IF NOT EXISTS idx_projects_created_at
ON projects(created_at DESC);

-- 用户查询索引（仅当 created_by 字段存在时）
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'projects' AND column_name = 'created_by'
    ) THEN
        CREATE INDEX IF NOT EXISTS idx_projects_created_by ON projects(created_by);
        CREATE INDEX IF NOT EXISTS idx_projects_user_status ON projects(created_by, status);
        RAISE NOTICE '✓ 创建了 projects 的 created_by 相关索引';
    ELSE
        RAISE NOTICE '⊙ projects 表没有 created_by 字段，跳过相关索引';
    END IF;
END $$;

-- 复合索引：项目组+状态
CREATE INDEX IF NOT EXISTS idx_projects_group_status
ON projects(project_group_id, status);

-- =====================================================
-- Tasks 表索引
-- =====================================================

-- 项目关联索引（最常用）
CREATE INDEX IF NOT EXISTS idx_tasks_project_id
ON tasks(project_id);

-- 状态筛选索引
CREATE INDEX IF NOT EXISTS idx_tasks_status
ON tasks(status);

-- 优先级筛选索引
CREATE INDEX IF NOT EXISTS idx_tasks_priority
ON tasks(priority);

-- 负责人查询索引
CREATE INDEX IF NOT EXISTS idx_tasks_owner
ON tasks(owner);

-- 截止日期索引（用于任务提醒）
CREATE INDEX IF NOT EXISTS idx_tasks_due_date
ON tasks(due_date);

-- 时间排序索引
CREATE INDEX IF NOT EXISTS idx_tasks_created_at
ON tasks(created_at DESC);

-- 复合索引：项目+状态（最常见查询）
CREATE INDEX IF NOT EXISTS idx_tasks_project_status
ON tasks(project_id, status);

-- 用户查询索引（仅当 created_by 字段存在时）
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'tasks' AND column_name = 'created_by'
    ) THEN
        CREATE INDEX IF NOT EXISTS idx_tasks_created_by ON tasks(created_by);
        CREATE INDEX IF NOT EXISTS idx_tasks_user_status ON tasks(created_by, status);
        RAISE NOTICE '✓ 创建了 tasks 的 created_by 相关索引';
    ELSE
        RAISE NOTICE '⊙ tasks 表没有 created_by 字段，跳过相关索引';
    END IF;
END $$;

-- 复合索引：负责人+状态
CREATE INDEX IF NOT EXISTS idx_tasks_owner_status
ON tasks(owner, status);

-- =====================================================
-- Subtasks 表索引
-- =====================================================

-- 父任务关联索引
CREATE INDEX IF NOT EXISTS idx_subtasks_task_id
ON subtasks(task_id);

-- 状态筛选索引
CREATE INDEX IF NOT EXISTS idx_subtasks_status
ON subtasks(status);

-- 复合索引：任务+状态
CREATE INDEX IF NOT EXISTS idx_subtasks_task_status
ON subtasks(task_id, status);

-- =====================================================
-- Notebooks 表索引（如果表存在）
-- =====================================================

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_name = 'notebooks'
    ) THEN
        -- 项目关联索引
        CREATE INDEX IF NOT EXISTS idx_notebooks_project_id ON notebooks(project_id);

        -- 任务关联索引
        CREATE INDEX IF NOT EXISTS idx_notebooks_task_id ON notebooks(task_id);

        -- 归档筛选索引
        CREATE INDEX IF NOT EXISTS idx_notebooks_is_archived ON notebooks(is_archived);

        -- 收藏筛选索引
        CREATE INDEX IF NOT EXISTS idx_notebooks_is_favorite ON notebooks(is_favorite);

        -- 时间排序索引
        CREATE INDEX IF NOT EXISTS idx_notebooks_updated_at ON notebooks(updated_at DESC);

        -- created_by 索引（如果字段存在）
        IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_name = 'notebooks' AND column_name = 'created_by'
        ) THEN
            CREATE INDEX IF NOT EXISTS idx_notebooks_created_by ON notebooks(created_by);
            CREATE INDEX IF NOT EXISTS idx_notebooks_user_archived ON notebooks(created_by, is_archived);
        END IF;

        -- 全文搜索索引（如果字段存在）
        IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_name = 'notebooks' AND column_name = 'title'
            AND EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_name = 'notebooks' AND column_name = 'content'
            )
        ) THEN
            CREATE INDEX IF NOT EXISTS idx_notebooks_search
            ON notebooks USING gin(to_tsvector('english', title || ' ' || COALESCE(content, '')));
        END IF;

        RAISE NOTICE '✓ 创建了 notebooks 表的索引';
    ELSE
        RAISE NOTICE '⊙ notebooks 表不存在，跳过';
    END IF;
END $$;

-- =====================================================
-- Project Groups 表索引
-- =====================================================

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'project_groups' AND column_name = 'created_by'
    ) THEN
        CREATE INDEX IF NOT EXISTS idx_project_groups_created_by ON project_groups(created_by);
        RAISE NOTICE '✓ 创建了 project_groups 的 created_by 索引';
    END IF;
END $$;

-- 时间排序索引
CREATE INDEX IF NOT EXISTS idx_project_groups_created_at
ON project_groups(created_at DESC);

-- =====================================================
-- Time Entries 表索引（如果表存在）
-- =====================================================

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_name = 'time_entries'
    ) THEN
        CREATE INDEX IF NOT EXISTS idx_time_entries_task_id ON time_entries(task_id);
        CREATE INDEX IF NOT EXISTS idx_time_entries_subtask_id ON time_entries(subtask_id);
        CREATE INDEX IF NOT EXISTS idx_time_entries_start_time ON time_entries(start_time);
        CREATE INDEX IF NOT EXISTS idx_time_entries_task_date ON time_entries(task_id, start_time);
        RAISE NOTICE '✓ 创建了 time_entries 表的索引';
    ELSE
        RAISE NOTICE '⊙ time_entries 表不存在，跳过';
    END IF;
END $$;

-- =====================================================
-- AI Conversations 表索引（如果表存在）
-- =====================================================

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_name = 'ai_conversations'
    ) THEN
        CREATE INDEX IF NOT EXISTS idx_ai_conversations_user_id ON ai_conversations(user_id);
        CREATE INDEX IF NOT EXISTS idx_ai_conversations_created_at ON ai_conversations(created_at DESC);

        -- last_message_at 索引（用于按最近对话排序）
        IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_name = 'ai_conversations' AND column_name = 'last_message_at'
        ) THEN
            CREATE INDEX IF NOT EXISTS idx_ai_conversations_last_message_at ON ai_conversations(last_message_at DESC);
        END IF;

        -- project_id 索引（如果字段存在）
        IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_name = 'ai_conversations' AND column_name = 'project_id'
        ) THEN
            CREATE INDEX IF NOT EXISTS idx_ai_conversations_project_id ON ai_conversations(project_id);
        END IF;

        RAISE NOTICE '✓ 创建了 ai_conversations 表的索引';
    ELSE
        RAISE NOTICE '⊙ ai_conversations 表不存在，跳过';
    END IF;
END $$;

-- =====================================================
-- Attachments 表索引
-- =====================================================

-- 项目关联索引
CREATE INDEX IF NOT EXISTS idx_attachments_project_id
ON attachments(project_id);

-- 任务关联索引
CREATE INDEX IF NOT EXISTS idx_attachments_task_id
ON attachments(task_id);

-- 子任务关联索引
CREATE INDEX IF NOT EXISTS idx_attachments_subtask_id
ON attachments(subtask_id);

-- 上传者查询索引
CREATE INDEX IF NOT EXISTS idx_attachments_uploaded_by
ON attachments(uploaded_by);

-- 时间排序索引
CREATE INDEX IF NOT EXISTS idx_attachments_created_at
ON attachments(created_at DESC);

-- =====================================================
-- 索引使用说明和性能监控
-- =====================================================

-- 查看索引使用情况（管理员工具）
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_tasks_project_id') THEN
        COMMENT ON INDEX idx_tasks_project_id IS '用于按项目查询任务，最常用的索引';
    END IF;

    IF EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_notebooks_search') THEN
        COMMENT ON INDEX idx_notebooks_search IS '全文搜索索引，用于笔记本内容搜索';
    END IF;
END $$;

-- 最后输出总结
DO $$
DECLARE
    index_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO index_count
    FROM pg_indexes
    WHERE schemaname = 'public'
    AND indexname LIKE 'idx_%';

    RAISE NOTICE '========================================';
    RAISE NOTICE '✓ 性能索引创建完成';
    RAISE NOTICE '索引总数: %', index_count;
    RAISE NOTICE '========================================';
END $$;
