-- 检查数据库中是否还有 planning 状态的任务

-- 1. 检查 tasks 表
SELECT
  'tasks' as table_name,
  COUNT(*) as planning_count
FROM tasks
WHERE status = 'planning';

-- 2. 检查 subtasks 表
SELECT
  'subtasks' as table_name,
  COUNT(*) as planning_count
FROM subtasks
WHERE status = 'planning';

-- 3. 列出所有 planning 任务（如果有）
SELECT
  id,
  name,
  status,
  project_id,
  created_at
FROM tasks
WHERE status = 'planning'
LIMIT 10;

-- 4. 检查 tasks 表的约束
SELECT
  conname as constraint_name,
  pg_get_constraintdef(oid) as constraint_definition
FROM pg_constraint
WHERE conrelid = 'tasks'::regclass
  AND conname LIKE '%status%';
