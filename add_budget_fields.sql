-- Add budget fields to projects and tasks tables

-- Add budget to projects table
ALTER TABLE projects ADD COLUMN budget DECIMAL(15,2) DEFAULT 0;
ALTER TABLE projects ADD COLUMN currency VARCHAR(3) DEFAULT 'CNY';

-- Add budget to tasks table
ALTER TABLE tasks ADD COLUMN budget DECIMAL(15,2) DEFAULT 0;

-- Add budget to subtasks table
ALTER TABLE subtasks ADD COLUMN budget DECIMAL(15,2) DEFAULT 0;