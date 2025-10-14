-- ==================================================
-- 为缺少 id 的关键结果批量添加 UUID
-- ==================================================
-- 创建日期: 2025-10-14
-- 用途: 修复 OKR 关键结果中缺失的 id 字段，使其可以点击切换状态
-- ==================================================

DO $$
DECLARE
  project_record RECORD;
  updated_krs jsonb;
  kr jsonb;
  kr_array jsonb := '[]'::jsonb;
  fixed_count INTEGER := 0;
BEGIN
  RAISE NOTICE '🔧 开始修复缺失的关键结果 id...';
  RAISE NOTICE '';

  -- 遍历所有有 OKR 的项目
  FOR project_record IN
    SELECT id, name, okr_key_results
    FROM projects
    WHERE okr_key_results IS NOT NULL
      AND jsonb_array_length(okr_key_results) > 0
  LOOP
    kr_array := '[]'::jsonb;

    -- 遍历每个关键结果
    FOR kr IN SELECT * FROM jsonb_array_elements(project_record.okr_key_results)
    LOOP
      -- 如果没有 id 或 id 为空，添加一个新的 UUID
      IF kr->>'id' IS NULL OR kr->>'id' = '' THEN
        kr := jsonb_set(kr, '{id}', to_jsonb(gen_random_uuid()::text));
        fixed_count := fixed_count + 1;
        RAISE NOTICE '✅ 项目 "%" 的关键结果 "%" 添加了 id: %',
          project_record.name,
          kr->>'title',
          kr->>'id';
      END IF;

      -- 如果缺少 isAchieved 字段，默认设置为 false
      IF kr->>'isAchieved' IS NULL THEN
        kr := jsonb_set(kr, '{isAchieved}', 'false'::jsonb);
        RAISE NOTICE '   ℹ️  为关键结果 "%" 添加了 isAchieved: false', kr->>'title';
      END IF;

      kr_array := kr_array || jsonb_build_array(kr);
    END LOOP;

    -- 更新项目的关键结果
    UPDATE projects
    SET okr_key_results = kr_array,
        updated_at = NOW()
    WHERE id = project_record.id;
  END LOOP;

  RAISE NOTICE '';
  RAISE NOTICE '🎉 完成！共修复了 % 个关键结果的 id 字段', fixed_count;
END $$;

-- 验证修复结果
SELECT
  '验证结果' as status,
  COUNT(*) as total_projects,
  SUM(CASE
    WHEN (
      SELECT COUNT(*)
      FROM jsonb_array_elements(okr_key_results) kr
      WHERE kr->>'id' IS NULL OR kr->>'id' = ''
    ) > 0 THEN 1
    ELSE 0
  END) as projects_with_missing_ids
FROM projects
WHERE okr_key_results IS NOT NULL
  AND jsonb_array_length(okr_key_results) > 0;

-- 显示修复后的数据示例
SELECT
  p.id,
  p.name,
  jsonb_pretty(p.okr_key_results) as key_results_formatted
FROM projects p
WHERE p.okr_key_results IS NOT NULL
  AND jsonb_array_length(p.okr_key_results) > 0
  AND p.name IN ('Deep heal 深度疗愈', 'AI 工程师培训平台')
ORDER BY p.name;
