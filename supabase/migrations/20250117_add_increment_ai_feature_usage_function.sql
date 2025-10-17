-- =====================================================
-- AI Feature Usage Increment Function
-- =====================================================
-- 目的: 提供原子性的 usage_count 递增操作
-- 日期: 2025-01-17
-- 相关功能: AI 功能调用计数
-- =====================================================

-- 1. 创建递增函数
-- =====================================================
CREATE OR REPLACE FUNCTION increment_ai_feature_usage(p_feature_key TEXT)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE ai_feature_configs
  SET
    usage_count = COALESCE(usage_count, 0) + 1,
    last_used_at = NOW()
  WHERE feature_key = p_feature_key;

  -- 如果没有匹配的行,记录警告
  IF NOT FOUND THEN
    RAISE WARNING 'AI feature config not found: %', p_feature_key;
  END IF;
END;
$$;

COMMENT ON FUNCTION increment_ai_feature_usage IS '原子性递增 AI 功能使用计数';

-- 2. 确保 ai_feature_configs 表有必要的字段
-- =====================================================
ALTER TABLE ai_feature_configs
  ADD COLUMN IF NOT EXISTS usage_count INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_used_at TIMESTAMPTZ;

COMMENT ON COLUMN ai_feature_configs.usage_count IS 'AI 功能累计调用次数';
COMMENT ON COLUMN ai_feature_configs.last_used_at IS '最后一次使用时间';

-- 3. 创建索引优化查询
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_ai_feature_configs_usage
  ON ai_feature_configs(feature_key, usage_count);

CREATE INDEX IF NOT EXISTS idx_ai_feature_configs_last_used
  ON ai_feature_configs(last_used_at DESC);

-- 4. 创建带 token 统计的增强版本函数
-- =====================================================
CREATE OR REPLACE FUNCTION increment_ai_feature_usage_with_stats(
  p_feature_key TEXT,
  p_tokens_used INTEGER DEFAULT 0,
  p_model_used TEXT DEFAULT NULL,
  p_execution_time_ms INTEGER DEFAULT 0,
  p_success BOOLEAN DEFAULT true,
  p_error_message TEXT DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_config_id UUID;
BEGIN
  -- 更新基本统计
  UPDATE ai_feature_configs
  SET
    usage_count = COALESCE(usage_count, 0) + 1,
    last_used_at = NOW()
  WHERE feature_key = p_feature_key
  RETURNING id INTO v_config_id;

  -- 如果配置不存在,抛出异常
  IF NOT FOUND THEN
    RAISE EXCEPTION 'AI feature config not found: %', p_feature_key;
  END IF;

  -- 可选: 插入详细的使用日志到单独的表
  -- (如果需要详细的调用历史,可以创建 ai_feature_usage_logs 表)
  -- INSERT INTO ai_feature_usage_logs (
  --   feature_config_id,
  --   tokens_used,
  --   model_used,
  --   execution_time_ms,
  --   success,
  --   error_message,
  --   created_at
  -- ) VALUES (
  --   v_config_id,
  --   p_tokens_used,
  --   p_model_used,
  --   p_execution_time_ms,
  --   p_success,
  --   p_error_message,
  --   NOW()
  -- );

EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'Failed to increment AI feature usage for %: %', p_feature_key, SQLERRM;
END;
$$;

COMMENT ON FUNCTION increment_ai_feature_usage_with_stats IS '递增 AI 功能使用计数,并可选记录详细统计信息';

-- 5. 创建可选的详细使用日志表 (按需使用)
-- =====================================================
-- 如果需要详细的调用历史记录,取消注释以下代码:

-- CREATE TABLE IF NOT EXISTS ai_feature_usage_logs (
--   id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
--   feature_config_id UUID NOT NULL REFERENCES ai_feature_configs(id) ON DELETE CASCADE,
--   tokens_used INTEGER DEFAULT 0,
--   model_used TEXT,
--   execution_time_ms INTEGER DEFAULT 0,
--   success BOOLEAN DEFAULT true,
--   error_message TEXT,
--   created_at TIMESTAMPTZ DEFAULT NOW()
-- );
--
-- CREATE INDEX IF NOT EXISTS idx_ai_feature_usage_logs_feature
--   ON ai_feature_usage_logs(feature_config_id, created_at DESC);
--
-- CREATE INDEX IF NOT EXISTS idx_ai_feature_usage_logs_model
--   ON ai_feature_usage_logs(model_used, created_at DESC);
--
-- COMMENT ON TABLE ai_feature_usage_logs IS 'AI 功能详细使用日志';

-- =====================================================
-- Migration 完成
-- =====================================================
--
-- 使用示例:
-- 1. 简单递增:
--    SELECT increment_ai_feature_usage('project_creation');
--
-- 2. 带统计信息:
--    SELECT increment_ai_feature_usage_with_stats(
--      'project_creation',
--      1234,  -- tokens_used
--      'deepseek/deepseek-chat-v3.1',  -- model_used
--      523,   -- execution_time_ms
--      true,  -- success
--      NULL   -- error_message
--    );
--
-- 验证:
--    SELECT feature_key, usage_count, last_used_at
--    FROM ai_feature_configs
--    ORDER BY last_used_at DESC NULLS LAST;
-- =====================================================
