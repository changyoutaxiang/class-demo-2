-- ============================================================================
-- 修复 projects.owner 字段
-- 策略: 将 owner 更新为 created_by 的值(使用真实的 auth.users ID)
-- ============================================================================

-- 第一步: 检查当前状态
SELECT
  'Step 1: 当前 owner 字段状态' as step,
  owner as current_owner,
  created_by,
  COUNT(*) as project_count
FROM projects
GROUP BY owner, created_by
ORDER BY project_count DESC;

-- 第二步: 更新所有项目的 owner 字段为 created_by
UPDATE projects
SET owner = created_by::text
WHERE owner != created_by::text OR owner IS NULL;

-- 第三步: 验证更新结果
SELECT
  'Step 2: 更新后的状态' as step,
  owner,
  created_by,
  COUNT(*) as project_count
FROM projects
GROUP BY owner, created_by
ORDER BY project_count DESC;

-- 第四步: 检查是否还有不匹配的记录
SELECT
  'Step 3: 不匹配记录检查' as step,
  COUNT(*) as mismatch_count
FROM projects
WHERE owner != created_by::text OR owner IS NULL;

-- 第五步: 显示前10个项目的详情
SELECT
  'Step 4: 项目详情' as step,
  id::text as project_id,
  name,
  owner,
  created_by::text as created_by_id,
  CASE
    WHEN owner = created_by::text THEN '✓ 匹配'
    ELSE '✗ 不匹配'
  END as status
FROM projects
ORDER BY created_at DESC
LIMIT 10;
