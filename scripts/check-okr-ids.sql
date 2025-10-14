-- 检查项目的 OKR 关键结果是否有 id 字段
-- 在 Supabase SQL Editor 中运行此脚本

SELECT
  p.id as project_id,
  p.name as project_name,
  p.okr_key_results,
  jsonb_array_length(COALESCE(p.okr_key_results, '[]'::jsonb)) as kr_count,
  -- 检查每个关键结果是否有 id 字段
  (
    SELECT COUNT(*)
    FROM jsonb_array_elements(COALESCE(p.okr_key_results, '[]'::jsonb)) kr
    WHERE kr->>'id' IS NULL OR kr->>'id' = ''
  ) as missing_id_count
FROM projects p
WHERE p.okr_key_results IS NOT NULL
  AND jsonb_array_length(p.okr_key_results) > 0
ORDER BY p.updated_at DESC
LIMIT 10;

-- 详细查看缺少 id 的关键结果
SELECT
  p.id as project_id,
  p.name as project_name,
  kr_element as key_result
FROM projects p,
  jsonb_array_elements(p.okr_key_results) kr_element
WHERE
  p.okr_key_results IS NOT NULL
  AND jsonb_array_length(p.okr_key_results) > 0
  AND (kr_element->>'id' IS NULL OR kr_element->>'id' = '')
LIMIT 20;
