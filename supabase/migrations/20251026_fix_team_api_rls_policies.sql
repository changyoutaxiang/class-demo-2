-- Migration: Fix RLS policies for Team API endpoints
-- Description: Add policies to allow team perspective APIs to query project_members and projects
-- Date: 2025-10-26
-- Issue: /api/team/[userId]/projects and /api/team/[userId]/tasks returning 400 Bad Request
-- Root Cause: Existing RLS policies on project_members table restrict cross-project queries
-- Decision: Q3 权限模型 - 完全开放（所有认证用户可查看团队成员的项目和任务）

-- ========================================
-- Step 1: Add policy for project_members table (team view access)
-- ========================================

-- Policy: Allow all authenticated users to view all project members
-- This enables team perspective APIs to query any user's project memberships
DROP POLICY IF EXISTS "Team view - all users can see project members" ON project_members;
CREATE POLICY "Team view - all users can see project members"
ON project_members
FOR SELECT
TO authenticated
USING (true);  -- Q3 decision: 完全开放

-- ========================================
-- Step 2: Verify projects table RLS policy
-- ========================================

-- Check if the open policy for projects already exists
-- If not, create it
DO $$
DECLARE
    policy_exists BOOLEAN;
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE tablename = 'projects'
        AND policyname = 'Allow authenticated users full access to projects'
    ) INTO policy_exists;

    IF NOT policy_exists THEN
        -- Create open policy for projects if it doesn't exist
        DROP POLICY IF EXISTS "Team view - all users can see projects" ON projects;
        CREATE POLICY "Team view - all users can see projects"
        ON projects
        FOR SELECT
        TO authenticated
        USING (true);

        RAISE NOTICE '✅ Created open policy for projects table';
    ELSE
        RAISE NOTICE '✅ Open policy for projects table already exists';
    END IF;
END $$;

-- ========================================
-- Step 3: Verify tasks table RLS policy
-- ========================================

-- Ensure tasks table allows all authenticated users to view
-- (needed for /api/team/[userId]/tasks)
DO $$
DECLARE
    policy_exists BOOLEAN;
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE tablename = 'tasks'
        AND policyname LIKE '%authenticated users%'
    ) INTO policy_exists;

    IF NOT policy_exists THEN
        DROP POLICY IF EXISTS "Team view - all users can see tasks" ON tasks;
        CREATE POLICY "Team view - all users can see tasks"
        ON tasks
        FOR SELECT
        TO authenticated
        USING (true);

        RAISE NOTICE '✅ Created open policy for tasks table';
    ELSE
        RAISE NOTICE '✅ Open policy for tasks table already exists';
    END IF;
END $$;

-- ========================================
-- Step 4: Verification
-- ========================================
DO $$
DECLARE
    pm_policy_count INTEGER;
    projects_policy_count INTEGER;
    tasks_policy_count INTEGER;
BEGIN
    -- Count policies
    SELECT COUNT(*) INTO pm_policy_count
    FROM pg_policies
    WHERE tablename = 'project_members';

    SELECT COUNT(*) INTO projects_policy_count
    FROM pg_policies
    WHERE tablename = 'projects';

    SELECT COUNT(*) INTO tasks_policy_count
    FROM pg_policies
    WHERE tablename = 'tasks';

    RAISE NOTICE '✅ project_members policies: %', pm_policy_count;
    RAISE NOTICE '✅ projects policies: %', projects_policy_count;
    RAISE NOTICE '✅ tasks policies: %', tasks_policy_count;

    -- Verify the specific team view policy exists
    IF EXISTS (
        SELECT 1 FROM pg_policies
        WHERE tablename = 'project_members'
        AND policyname = 'Team view - all users can see project members'
    ) THEN
        RAISE NOTICE '✅ Team view policy for project_members is active';
    ELSE
        RAISE WARNING '⚠️ Team view policy for project_members NOT found';
    END IF;
END $$;

-- ========================================
-- Step 5: Add explanatory comments
-- ========================================
COMMENT ON POLICY "Team view - all users can see project members" ON project_members IS
'Team perspective feature (Q3 decision: 完全开放). Allows all authenticated users to view project memberships for team overview and member detail pages.';

-- ========================================
-- Step 6: Testing queries (commented, for manual verification)
-- ========================================

-- Test 1: Verify any user can query another user's project memberships
-- SELECT pm.*, p.name
-- FROM project_members pm
-- JOIN projects p ON pm.project_id = p.id
-- WHERE pm.user_id = 'some-user-id'
-- LIMIT 5;

-- Test 2: Verify nested query works (API pattern)
-- SELECT
--   pm.role,
--   pm.joined_at,
--   p.id,
--   p.name,
--   p.status
-- FROM project_members pm
-- JOIN projects p ON pm.project_id = p.id
-- WHERE pm.user_id = 'some-user-id'
-- ORDER BY pm.joined_at DESC;

-- Test 3: Verify tasks query works
-- SELECT t.*, p.name as project_name
-- FROM tasks t
-- LEFT JOIN projects p ON t.project_id = p.id
-- WHERE t.assigned_to = 'some-user-id'
-- ORDER BY t.due_date ASC NULLS LAST
-- LIMIT 10;
