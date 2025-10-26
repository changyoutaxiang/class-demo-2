-- Migration: Verify and add missing fields to users table
-- Description: Ensures users table has all required fields for Team page
-- Date: 2025-10-26
-- Related: docs/团队视角MVP开发总结.md - Priority 1 Issue #2

-- First, check existing columns
DO $$
DECLARE
    column_exists BOOLEAN;
BEGIN
    -- Check and add 'department' field
    SELECT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'department'
    ) INTO column_exists;

    IF NOT column_exists THEN
        ALTER TABLE users ADD COLUMN department VARCHAR(100);
        RAISE NOTICE 'Added column: department';
    ELSE
        RAISE NOTICE 'Column already exists: department';
    END IF;

    -- Check and add 'position' field
    SELECT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'position'
    ) INTO column_exists;

    IF NOT column_exists THEN
        ALTER TABLE users ADD COLUMN position VARCHAR(100);
        RAISE NOTICE 'Added column: position';
    ELSE
        RAISE NOTICE 'Column already exists: position';
    END IF;

    -- Check and add 'status' field
    SELECT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'status'
    ) INTO column_exists;

    IF NOT column_exists THEN
        ALTER TABLE users ADD COLUMN status VARCHAR(20) DEFAULT 'active';
        RAISE NOTICE 'Added column: status';
    ELSE
        RAISE NOTICE 'Column already exists: status';
    END IF;

    -- Check and add 'role' field
    SELECT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'role'
    ) INTO column_exists;

    IF NOT column_exists THEN
        ALTER TABLE users ADD COLUMN role VARCHAR(50) DEFAULT 'member';
        RAISE NOTICE 'Added column: role';
    ELSE
        RAISE NOTICE 'Column already exists: role';
    END IF;

    -- Check and add 'avatar' field
    SELECT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'avatar'
    ) INTO column_exists;

    IF NOT column_exists THEN
        ALTER TABLE users ADD COLUMN avatar TEXT;
        RAISE NOTICE 'Added column: avatar';
    ELSE
        RAISE NOTICE 'Column already exists: avatar';
    END IF;
END $$;

-- Add comments for documentation
COMMENT ON COLUMN users.department IS 'User department/team name';
COMMENT ON COLUMN users.position IS 'User job title/position';
COMMENT ON COLUMN users.status IS 'User status: active, on_leave, inactive';
COMMENT ON COLUMN users.role IS 'User role: admin, manager, member';
COMMENT ON COLUMN users.avatar IS 'User avatar URL';

-- Update existing users to have default status if null
UPDATE users SET status = 'active' WHERE status IS NULL;
UPDATE users SET role = 'member' WHERE role IS NULL;

-- Verification query (output will show in migration log)
DO $$
DECLARE
    col_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO col_count
    FROM information_schema.columns
    WHERE table_name = 'users'
    AND column_name IN ('department', 'position', 'status', 'role', 'avatar');

    RAISE NOTICE '✅ Verification: Found % out of 5 required columns in users table', col_count;

    IF col_count = 5 THEN
        RAISE NOTICE '✅ All required columns exist in users table';
    ELSE
        RAISE WARNING '⚠️ Missing columns in users table. Expected 5, found %', col_count;
    END IF;
END $$;
