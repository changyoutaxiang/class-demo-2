-- 为新增的 AI 功能配置默认模型
-- 创建日期: 2025-10-15
-- 版本: v1.2
-- 描述: 为 6 个新增功能设置主模型和备用模型

-- ============================================================================
-- 设置默认模型
-- ============================================================================

-- ============================================================================
-- 优化：使用 CTE 避免重复子查询
-- ============================================================================

WITH model_ids AS (
  SELECT
    MAX(CASE WHEN model_id = 'deepseek/deepseek-chat-v3.1' THEN id END) as primary_model_id,
    MAX(CASE WHEN model_id = 'anthropic/claude-sonnet-4' THEN id END) as fallback_model_id
  FROM ai_available_models
  WHERE model_id IN ('deepseek/deepseek-chat-v3.1', 'anthropic/claude-sonnet-4')
)
UPDATE ai_feature_configs
SET
  selected_model_id = model_ids.primary_model_id,
  fallback_model_id = model_ids.fallback_model_id,
  updated_at = NOW()
FROM model_ids
WHERE feature_key IN ('chat', 'conversations', 'generate_tags', 'planner', 'recommendations', 'suggest_tags')
  AND selected_model_id IS NULL;

-- ============================================================================
-- 验证模型配置
-- ============================================================================

-- 查看所有功能的模型配置情况
SELECT
  fc.feature_key,
  fc.feature_name,
  fc.category,
  sm.model_name as selected_model,
  fm.model_name as fallback_model,
  CASE
    WHEN fc.selected_model_id IS NOT NULL AND fc.fallback_model_id IS NOT NULL THEN '✅ 已配置'
    WHEN fc.selected_model_id IS NOT NULL THEN '⚠️ 只有主模型'
    ELSE '❌ 未配置模型'
  END as status
FROM ai_feature_configs fc
LEFT JOIN ai_available_models sm ON fc.selected_model_id = sm.id
LEFT JOIN ai_available_models fm ON fc.fallback_model_id = fm.id
WHERE fc.feature_key IN ('chat', 'conversations', 'generate_tags', 'planner', 'recommendations', 'suggest_tags')
ORDER BY fc.feature_key;

-- 预期结果：所有 6 个功能的 status 都是 '✅ 已配置'
