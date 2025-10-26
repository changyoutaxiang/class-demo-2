-- Migration: Add RLS policies for Team page views and tables
-- Description: Ensures proper row-level security for member_workload_stats view and related tables
-- Date: 2025-10-26
-- Related: docs/团队视角MVP开发总结.md - Priority 1 Issue #1
-- Decision: Q3 权限模型 - 完全开放（所有用户可见）

-- ========================================
-- Step 1: Enable RLS on users table (if not already enabled)
-- ========================================
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- ========================================
-- Step 2: Create RLS policies for users table
-- ========================================

-- Policy: All authenticated users can view all active users
-- Rationale: Team page needs to show all team members
DROP POLICY IF EXISTS "Users can view all active users" ON users;
CREATE POLICY "Users can view all active users"
ON users
FOR SELECT
TO authenticated
USING (status = 'active' OR status IS NULL);

-- Policy: Users can only update their own profile
DROP POLICY IF EXISTS "Users can update own profile" ON users;
CREATE POLICY "Users can update own profile"
ON users
FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- Policy: Users can view their own data regardless of status
DROP POLICY IF EXISTS "Users can view own data" ON users;
CREATE POLICY "Users can view own data"
ON users
FOR SELECT
TO authenticated
USING (auth.uid() = id);

-- ========================================
-- Step 3: Grant access to member_workload_stats view
-- ========================================

-- Since views inherit RLS from base tables, we need to ensure
-- the view can be accessed by authenticated users
GRANT SELECT ON member_workload_stats TO authenticated;

-- Add comment explaining the security model
COMMENT ON VIEW member_workload_stats IS
'Aggregated member workload statistics. Security: RLS inherited from users table. All authenticated users can view active members (Q3 decision: 完全开放).';

-- ========================================
-- Step 4: Verify RLS policies
-- ========================================
DO $$
DECLARE
    policy_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO policy_count
    FROM pg_policies
    WHERE tablename = 'users';

    RAISE NOTICE '✅ Found % RLS policies on users table', policy_count;

    IF policy_count >= 3 THEN
        RAISE NOTICE '✅ RLS policies configured successfully';
    ELSE
        RAISE WARNING '⚠️ Expected at least 3 policies, found %', policy_count;
    END IF;
END $$;

-- ========================================
-- Step 5: Security testing queries (commented out, for manual testing)
-- ========================================

-- Test 1: Verify authenticated users can see active users
-- SELECT COUNT(*) FROM users WHERE status = 'active';

-- Test 2: Verify member_workload_stats view is accessible
-- SELECT COUNT(*) FROM member_workload_stats;

-- Test 3: Verify users cannot see inactive users (unless it's themselves)
-- SELECT COUNT(*) FROM users WHERE status = 'inactive';

-- Test 4: List all RLS policies on users table
-- SELECT * FROM pg_policies WHERE tablename = 'users';
