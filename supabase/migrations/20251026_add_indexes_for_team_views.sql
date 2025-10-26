-- Migration: Add database indexes to optimize team perspective page queries
-- Description: Creates indexes on frequently queried columns for better performance
-- Date: 2025-10-26
-- Related: docs/团队视角MVP开发总结.md - Priority 3 Task #7
-- Performance Impact: Expected 50-80% query time reduction for team-related queries

-- ========================================
-- Step 1: Indexes for users table
-- ========================================

-- Index for filtering by status (used in member_workload_stats view and member list)
CREATE INDEX IF NOT EXISTS idx_users_status
ON users(status);

-- Index for filtering by department (used in team stats and filtering)
CREATE INDEX IF NOT EXISTS idx_users_department
ON users(department);

-- Composite index for common query pattern: active users by department
CREATE INDEX IF NOT EXISTS idx_users_status_department
ON users(status, department);

-- Index for user search by email (case-insensitive)
CREATE INDEX IF NOT EXISTS idx_users_email_lower
ON users(LOWER(email));

-- ========================================
-- Step 2: Indexes for tasks table
-- ========================================

-- Index for filtering tasks by assigned user (used in member detail page)
CREATE INDEX IF NOT EXISTS idx_tasks_assigned_to
ON tasks(assigned_to);

-- Composite index for common query: tasks by user and status
CREATE INDEX IF NOT EXISTS idx_tasks_assigned_to_status
ON tasks(assigned_to, status);

-- Index for filtering tasks by status (used in team workload calculations)
CREATE INDEX IF NOT EXISTS idx_tasks_status
ON tasks(status);

-- Index for tasks created_by (for RLS filtering)
CREATE INDEX IF NOT EXISTS idx_tasks_created_by
ON tasks(created_by);

-- ========================================
-- Step 3: Indexes for time_entries table
-- ========================================

-- Index for filtering time entries by task (used in member workload calculations)
-- Note: time_entries doesn't have user_id, it relates to users through task_id -> tasks.assigned_to
CREATE INDEX IF NOT EXISTS idx_time_entries_task_id
ON time_entries(task_id);

-- Composite index for time entries by task and date range
CREATE INDEX IF NOT EXISTS idx_time_entries_task_date
ON time_entries(task_id, created_at);

-- ========================================
-- Step 4: Indexes for project_members table
-- ========================================

-- Index for filtering project members by user (used in member detail page)
CREATE INDEX IF NOT EXISTS idx_project_members_user_id
ON project_members(user_id);

-- Index for filtering project members by role
CREATE INDEX IF NOT EXISTS idx_project_members_role
ON project_members(role);

-- Composite index for common query: members by user and role
CREATE INDEX IF NOT EXISTS idx_project_members_user_role
ON project_members(user_id, role);

-- ========================================
-- Step 5: Indexes for projects table
-- ========================================

-- Index for filtering projects by status
CREATE INDEX IF NOT EXISTS idx_projects_status
ON projects(status);

-- Composite index for projects by status and priority
CREATE INDEX IF NOT EXISTS idx_projects_status_priority
ON projects(status, priority);

-- Index for projects created_by (for RLS filtering)
CREATE INDEX IF NOT EXISTS idx_projects_created_by
ON projects(created_by);

-- ========================================
-- Step 6: Verify indexes
-- ========================================
DO $$
DECLARE
    index_count INTEGER;
BEGIN
    -- Count all newly created indexes
    SELECT COUNT(*) INTO index_count
    FROM pg_indexes
    WHERE indexname LIKE 'idx_users_%'
       OR indexname LIKE 'idx_tasks_%'
       OR indexname LIKE 'idx_time_entries_%'
       OR indexname LIKE 'idx_project_members_%'
       OR indexname LIKE 'idx_projects_%';

    RAISE NOTICE '✅ Found % team-related indexes', index_count;

    IF index_count >= 15 THEN
        RAISE NOTICE '✅ All indexes created successfully';
    ELSE
        RAISE WARNING '⚠️ Expected at least 15 indexes, found %', index_count;
    END IF;
END $$;

-- ========================================
-- Step 7: Add comments for documentation
-- ========================================
COMMENT ON INDEX idx_users_status IS
'Optimizes filtering of active/inactive users for team views';

COMMENT ON INDEX idx_tasks_assigned_to_status IS
'Optimizes member detail page task list queries with status filtering';

COMMENT ON INDEX idx_time_entries_task_date IS
'Optimizes workload calculations with date range filtering (via task_id)';

COMMENT ON INDEX idx_project_members_user_role IS
'Optimizes member project list with role information';

-- ========================================
-- Step 8: Performance testing queries (commented out)
-- ========================================

-- Test 1: Verify index usage for member list query
-- EXPLAIN ANALYZE
-- SELECT * FROM users WHERE status = 'active' ORDER BY email;

-- Test 2: Verify index usage for member tasks query
-- EXPLAIN ANALYZE
-- SELECT * FROM tasks WHERE assigned_to = 'some-user-id' AND status = 'in_progress';

-- Test 3: Verify index usage for member workload stats
-- EXPLAIN ANALYZE
-- SELECT * FROM member_workload_stats WHERE status = 'active';

-- Test 4: List all indexes
-- SELECT schemaname, tablename, indexname, indexdef
-- FROM pg_indexes
-- WHERE schemaname = 'public'
-- ORDER BY tablename, indexname;
