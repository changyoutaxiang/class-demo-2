-- ============================================================================
-- AI 配置修复验证脚本
-- 日期: 2025-10-15
-- 用途: 验证触发器修复和功能补充是否成功
-- ============================================================================

-- ============================================================================
-- 验证 1: 触发器检查
-- ============================================================================
SELECT
  '触发器验证' as check_type,
  trigger_name,
  event_manipulation,
  action_timing,
  '✅' as status
FROM information_schema.triggers
WHERE event_object_table = 'ai_feature_configs'
ORDER BY trigger_name;

-- 预期结果：
-- trigger_log_ai_config_insert | INSERT | AFTER  | ✅
-- trigger_log_ai_config_update | UPDATE | BEFORE | ✅

-- ============================================================================
-- 验证 2: 功能配置总数
-- ============================================================================
SELECT
  '功能配置总数' as check_type,
  COUNT(*) as total_features,
  CASE
    WHEN COUNT(*) = 25 THEN '✅ 正确（预期 25 个）'
    ELSE '❌ 错误（当前 ' || COUNT(*) || ' 个，预期 25 个）'
  END as status
FROM ai_feature_configs;

-- ============================================================================
-- 验证 3: 新增功能配置
-- ============================================================================
SELECT
  '新增功能验证' as check_type,
  feature_key,
  feature_name,
  category,
  is_enabled,
  CASE
    WHEN is_enabled THEN '✅'
    ELSE '⚠️ 未启用'
  END as status
FROM ai_feature_configs
WHERE feature_key IN ('chat', 'conversations', 'generate_tags', 'planner', 'recommendations', 'suggest_tags')
ORDER BY feature_key;

-- 预期结果：6 条记录，所有 is_enabled = true

-- ============================================================================
-- 验证 4: 配置历史记录
-- ============================================================================
SELECT
  '配置历史验证' as check_type,
  feature_key,
  change_type,
  COUNT(*) as history_count,
  CASE
    WHEN COUNT(*) = 1 THEN '✅ 正确'
    ELSE '⚠️ 有 ' || COUNT(*) || ' 条记录'
  END as status
FROM ai_config_history
WHERE feature_key IN ('chat', 'conversations', 'generate_tags', 'planner', 'recommendations', 'suggest_tags')
  AND change_type = 'create'
GROUP BY feature_key, change_type
ORDER BY feature_key;

-- 预期结果：每个功能只有 1 条 CREATE 记录

-- ============================================================================
-- 验证 5: 外键约束检查
-- ============================================================================
SELECT
  '外键约束验证' as check_type,
  h.feature_key,
  h.feature_config_id IS NOT NULL as has_foreign_key,
  c.id IS NOT NULL as config_exists,
  CASE
    WHEN h.feature_config_id IS NOT NULL AND c.id IS NOT NULL THEN '✅ 外键关联正确'
    ELSE '❌ 外键关联失败'
  END as status
FROM ai_config_history h
LEFT JOIN ai_feature_configs c ON h.feature_config_id = c.id
WHERE h.feature_key IN ('chat', 'conversations', 'generate_tags', 'planner', 'recommendations', 'suggest_tags')
ORDER BY h.feature_key;

-- 预期结果：所有记录的 status 都是 '✅ 外键关联正确'

-- ============================================================================
-- 验证 6: 分类统计
-- ============================================================================
SELECT
  '功能分类统计' as check_type,
  category,
  COUNT(*) as count,
  CASE category
    WHEN 'project' THEN CASE WHEN COUNT(*) = 5 THEN '✅' ELSE '⚠️ 预期 5 个' END
    WHEN 'chat' THEN CASE WHEN COUNT(*) = 4 THEN '✅' ELSE '⚠️ 预期 4 个' END
    WHEN 'analysis' THEN CASE WHEN COUNT(*) = 5 THEN '✅' ELSE '⚠️ 预期 5 个' END
    WHEN 'report' THEN CASE WHEN COUNT(*) = 2 THEN '✅' ELSE '⚠️ 预期 2 个' END
    WHEN 'task' THEN CASE WHEN COUNT(*) = 1 THEN '✅' ELSE '⚠️ 预期 1 个' END
    WHEN 'other' THEN CASE WHEN COUNT(*) = 8 THEN '✅' ELSE '⚠️ 预期 8 个' END
    ELSE '⚠️ 未知分类'
  END as status
FROM ai_feature_configs
GROUP BY category
ORDER BY category;

-- 预期结果：
-- analysis | 5 | ✅
-- chat     | 4 | ✅
-- other    | 8 | ✅
-- project  | 5 | ✅
-- report   | 2 | ✅
-- task     | 1 | ✅

-- ============================================================================
-- 验证 7: 提示词完整性检查
-- ============================================================================
SELECT
  '提示词完整性' as check_type,
  feature_key,
  system_prompt IS NOT NULL AND system_prompt != '' as has_system_prompt,
  user_prompt_template IS NOT NULL AND user_prompt_template != '' as has_user_template,
  CASE
    WHEN system_prompt IS NOT NULL AND system_prompt != ''
     AND user_prompt_template IS NOT NULL AND user_prompt_template != ''
    THEN '✅'
    ELSE '❌ 缺少提示词'
  END as status
FROM ai_feature_configs
WHERE feature_key IN ('chat', 'conversations', 'generate_tags', 'planner', 'recommendations', 'suggest_tags')
ORDER BY feature_key;

-- 预期结果：所有功能的 status 都是 '✅'

-- ============================================================================
-- 验证 8: 参数合理性检查
-- ============================================================================
SELECT
  '参数合理性' as check_type,
  feature_key,
  temperature,
  max_tokens,
  CASE
    WHEN temperature >= 0 AND temperature <= 1
     AND max_tokens > 0 AND max_tokens <= 4000
    THEN '✅'
    ELSE '⚠️ 参数异常'
  END as status
FROM ai_feature_configs
WHERE feature_key IN ('chat', 'conversations', 'generate_tags', 'planner', 'recommendations', 'suggest_tags')
ORDER BY feature_key;

-- 预期结果：所有功能的 status 都是 '✅'

-- ============================================================================
-- 验证总结
-- ============================================================================
SELECT
  '🎯 验证总结' as summary,
  '总配置数: ' || (SELECT COUNT(*) FROM ai_feature_configs) || ' 个' as total,
  '新增配置: 6 个' as added,
  '触发器状态: ' ||
    CASE
      WHEN (SELECT COUNT(*) FROM information_schema.triggers WHERE event_object_table = 'ai_feature_configs') = 2
      THEN '✅ 正常'
      ELSE '❌ 异常'
    END as trigger_status,
  '外键完整性: ' ||
    CASE
      WHEN (SELECT COUNT(*) FROM ai_config_history h
            LEFT JOIN ai_feature_configs c ON h.feature_config_id = c.id
            WHERE h.feature_config_id IS NOT NULL AND c.id IS NULL) = 0
      THEN '✅ 正常'
      ELSE '❌ 有孤立记录'
    END as fk_integrity;
