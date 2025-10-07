-- =====================================================
-- Day 11: 性能优化索引
-- 创建时间: 2025-10-07
-- 说明: 添加缺失的数据库索引以优化查询性能
-- =====================================================

-- =====================================================
-- Projects 表索引
-- =====================================================

-- 用户查询索引（最常用）
CREATE INDEX IF NOT EXISTS idx_projects_created_by
ON projects(created_by);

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

-- 复合索引：用户+状态（常见查询组合）
CREATE INDEX IF NOT EXISTS idx_projects_user_status
ON projects(created_by, status);

-- 复合索引：项目组+状态
CREATE INDEX IF NOT EXISTS idx_projects_group_status
ON projects(project_group_id, status);

-- =====================================================
-- Tasks 表索引
-- =====================================================

-- 项目关联索引（最常用）
CREATE INDEX IF NOT EXISTS idx_tasks_project_id
ON tasks(project_id);

-- 用户查询索引
CREATE INDEX IF NOT EXISTS idx_tasks_created_by
ON tasks(created_by);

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

-- 复合索引：用户+状态
CREATE INDEX IF NOT EXISTS idx_tasks_user_status
ON tasks(created_by, status);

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
-- Notebooks 表索引
-- =====================================================

-- 用户查询索引
CREATE INDEX IF NOT EXISTS idx_notebooks_created_by
ON notebooks(created_by);

-- 项目关联索引
CREATE INDEX IF NOT EXISTS idx_notebooks_project_id
ON notebooks(project_id);

-- 任务关联索引
CREATE INDEX IF NOT EXISTS idx_notebooks_task_id
ON notebooks(task_id);

-- 归档筛选索引
CREATE INDEX IF NOT EXISTS idx_notebooks_is_archived
ON notebooks(is_archived);

-- 收藏筛选索引
CREATE INDEX IF NOT EXISTS idx_notebooks_is_favorite
ON notebooks(is_favorite);

-- 时间排序索引（降序）
CREATE INDEX IF NOT EXISTS idx_notebooks_updated_at
ON notebooks(updated_at DESC);

-- 复合索引：用户+归档状态
CREATE INDEX IF NOT EXISTS idx_notebooks_user_archived
ON notebooks(created_by, is_archived);

-- 全文搜索索引（GIN 索引）
CREATE INDEX IF NOT EXISTS idx_notebooks_search
ON notebooks
USING gin(to_tsvector('english', title || ' ' || COALESCE(content, '')));

-- =====================================================
-- Project Groups 表索引
-- =====================================================

-- 用户查询索引
CREATE INDEX IF NOT EXISTS idx_project_groups_created_by
ON project_groups(created_by);

-- 时间排序索引
CREATE INDEX IF NOT EXISTS idx_project_groups_created_at
ON project_groups(created_at DESC);

-- =====================================================
-- Time Entries 表索引
-- =====================================================

-- 任务关联索引
CREATE INDEX IF NOT EXISTS idx_time_entries_task_id
ON time_entries(task_id);

-- 用户查询索引
CREATE INDEX IF NOT EXISTS idx_time_entries_user_id
ON time_entries(user_id);

-- 日期范围查询索引
CREATE INDEX IF NOT EXISTS idx_time_entries_start_time
ON time_entries(start_time);

-- 复合索引：任务+日期
CREATE INDEX IF NOT EXISTS idx_time_entries_task_date
ON time_entries(task_id, start_time);

-- =====================================================
-- AI Conversations 表索引
-- =====================================================

-- 用户查询索引
CREATE INDEX IF NOT EXISTS idx_ai_conversations_user_id
ON ai_conversations(user_id);

-- 项目关联索引
CREATE INDEX IF NOT EXISTS idx_ai_conversations_project_id
ON ai_conversations(project_id);

-- 时间排序索引
CREATE INDEX IF NOT EXISTS idx_ai_conversations_created_at
ON ai_conversations(created_at DESC);

-- =====================================================
-- Attachments 表索引（文件附件）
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
COMMENT ON INDEX idx_projects_created_by IS '用于按用户查询项目，最常用的索引';
COMMENT ON INDEX idx_tasks_project_id IS '用于按项目查询任务，最常用的索引';
COMMENT ON INDEX idx_notebooks_search IS '全文搜索索引，用于笔记本内容搜索';

-- 监控慢查询（需要管理员权限）
-- SELECT * FROM pg_stat_statements
-- WHERE mean_exec_time > 1000
-- ORDER BY mean_exec_time DESC
-- LIMIT 10;

-- 查看表大小和索引大小
-- SELECT
--   schemaname,
--   tablename,
--   pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS total_size,
--   pg_size_pretty(pg_indexes_size(schemaname||'.'||tablename)) AS index_size
-- FROM pg_tables
-- WHERE schemaname = 'public'
-- ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
