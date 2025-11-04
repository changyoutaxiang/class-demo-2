-- Add key_tasks field to projects table
-- Migration: 20251104_add_key_tasks_to_projects
-- Purpose: Support marking up to 2 key tasks per project

ALTER TABLE projects
ADD COLUMN IF NOT EXISTS key_tasks UUID[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS key_task VARCHAR(200);

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_projects_key_tasks ON projects USING GIN (key_tasks);

-- Add comment
COMMENT ON COLUMN projects.key_tasks IS 'Array of task IDs marked as key tasks (max 2)';
COMMENT ON COLUMN projects.key_task IS 'Name of the first key task (for backward compatibility)';

-- Update RLS policies if needed (projects table should already have RLS enabled)
-- This migration assumes RLS is already enabled on the projects table
