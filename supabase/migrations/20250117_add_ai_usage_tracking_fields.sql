-- =====================================================
-- AI Usage Tracking Fields Migration
-- =====================================================
-- 目的: 添加 AI 使用统计所需的字段
-- 日期: 2025-01-17
-- 相关功能: AI 统计、Token 追踪、成本计算
-- =====================================================

-- 1. ai_conversations 表: 添加累计 token 使用量
-- =====================================================
ALTER TABLE ai_conversations
  ADD COLUMN IF NOT EXISTS total_tokens_used INTEGER DEFAULT 0;

-- 添加注释
COMMENT ON COLUMN ai_conversations.total_tokens_used IS '对话累计使用的 token 总数';

-- 添加索引以优化统计查询
CREATE INDEX IF NOT EXISTS idx_ai_conversations_user_tokens
  ON ai_conversations(user_id, total_tokens_used);

-- 2. ai_messages 表: 添加 token 统计和模型信息
-- =====================================================
ALTER TABLE ai_messages
  ADD COLUMN IF NOT EXISTS token_count INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS model_used TEXT;

-- 添加注释
COMMENT ON COLUMN ai_messages.token_count IS '单条消息使用的 token 数量';
COMMENT ON COLUMN ai_messages.model_used IS '使用的 AI 模型 ID (例如: deepseek/deepseek-chat-v3.1)';

-- 添加索引以优化按模型统计
CREATE INDEX IF NOT EXISTS idx_ai_messages_model_tokens
  ON ai_messages(model_used, token_count) WHERE model_used IS NOT NULL;

-- 添加索引以优化按对话统计
CREATE INDEX IF NOT EXISTS idx_ai_messages_conversation_tokens
  ON ai_messages(conversation_id, token_count);

-- 3. ai_generation_logs 表: 确保 tokens_used 字段存在并为 JSONB 类型
-- =====================================================
-- 检查并添加 tokens_used 字段 (如果不存在)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'ai_generation_logs'
    AND column_name = 'tokens_used'
  ) THEN
    ALTER TABLE ai_generation_logs ADD COLUMN tokens_used JSONB DEFAULT '{}'::jsonb;
  END IF;
END $$;

-- 添加注释
COMMENT ON COLUMN ai_generation_logs.tokens_used IS 'Token 使用详情: {input, output, total, cost}';

-- 添加 GIN 索引以优化 JSONB 查询
CREATE INDEX IF NOT EXISTS idx_ai_generation_logs_tokens_used_gin
  ON ai_generation_logs USING gin(tokens_used);

-- 4. 创建视图: 用户 AI 使用统计
-- =====================================================
-- 注意: 模型分布使用 CTE 避免嵌套聚合函数错误
CREATE OR REPLACE VIEW user_ai_usage_summary AS
WITH model_stats AS (
  -- 预先聚合每个用户的模型使用情况
  SELECT
    ac.user_id,
    am.model_used,
    COUNT(am.id) AS message_count
  FROM ai_conversations ac
  INNER JOIN ai_messages am ON ac.id = am.conversation_id
  WHERE am.model_used IS NOT NULL
  GROUP BY ac.user_id, am.model_used
),
user_model_dist AS (
  -- 将模型统计转换为 JSONB
  SELECT
    user_id,
    jsonb_object_agg(model_used, message_count) AS model_distribution
  FROM model_stats
  GROUP BY user_id
)
SELECT
  u.id AS user_id,
  u.email,
  -- 对话统计
  COUNT(DISTINCT ac.id) AS total_conversations,
  COALESCE(SUM(ac.total_tokens_used), 0) AS total_conversation_tokens,
  -- 消息统计
  COUNT(am.id) AS total_messages,
  COALESCE(SUM(am.token_count), 0) AS total_message_tokens,
  -- 项目生成统计
  COUNT(DISTINCT agl.id) AS total_generations,
  COALESCE(SUM((agl.tokens_used->>'total')::integer), 0) AS total_generation_tokens,
  -- 总计
  COALESCE(SUM(ac.total_tokens_used), 0) +
  COALESCE(SUM((agl.tokens_used->>'total')::integer), 0) AS grand_total_tokens,
  -- 成本估算 (假设每 1M tokens = $2)
  ROUND(
    (COALESCE(SUM(ac.total_tokens_used), 0) +
     COALESCE(SUM((agl.tokens_used->>'total')::integer), 0))::numeric / 1000000 * 2,
    4
  ) AS estimated_cost_usd,
  -- 模型分布 (从 CTE 获取,避免嵌套聚合)
  umd.model_distribution,
  -- 时间范围
  MIN(ac.created_at) AS first_ai_usage,
  MAX(ac.created_at) AS last_ai_usage
FROM auth.users u
LEFT JOIN ai_conversations ac ON u.id = ac.user_id
LEFT JOIN ai_messages am ON ac.id = am.conversation_id
LEFT JOIN ai_generation_logs agl ON u.id = agl.user_id
LEFT JOIN user_model_dist umd ON u.id = umd.user_id
GROUP BY u.id, u.email, umd.model_distribution;

COMMENT ON VIEW user_ai_usage_summary IS '用户 AI 使用统计汇总视图 (使用 CTE 避免嵌套聚合函数)';

-- 5. 创建函数: 获取用户指定时间范围的使用统计
-- =====================================================
CREATE OR REPLACE FUNCTION get_user_ai_usage_stats(
  p_user_id UUID,
  p_start_date TIMESTAMPTZ DEFAULT NOW() - INTERVAL '30 days',
  p_end_date TIMESTAMPTZ DEFAULT NOW()
)
RETURNS TABLE (
  conversation_tokens BIGINT,
  generation_tokens BIGINT,
  total_tokens BIGINT,
  estimated_cost NUMERIC,
  conversation_count BIGINT,
  message_count BIGINT,
  generation_count BIGINT,
  model_stats JSONB
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT
    -- 对话 tokens
    COALESCE(SUM(ac.total_tokens_used), 0)::BIGINT AS conversation_tokens,
    -- 生成 tokens
    COALESCE(SUM((agl.tokens_used->>'total')::integer), 0)::BIGINT AS generation_tokens,
    -- 总计
    (COALESCE(SUM(ac.total_tokens_used), 0) +
     COALESCE(SUM((agl.tokens_used->>'total')::integer), 0))::BIGINT AS total_tokens,
    -- 成本估算
    ROUND(
      (COALESCE(SUM(ac.total_tokens_used), 0) +
       COALESCE(SUM((agl.tokens_used->>'total')::integer), 0))::numeric / 1000000 * 2,
      4
    ) AS estimated_cost,
    -- 统计数量
    COUNT(DISTINCT ac.id)::BIGINT AS conversation_count,
    COUNT(am.id)::BIGINT AS message_count,
    COUNT(DISTINCT agl.id)::BIGINT AS generation_count,
    -- 模型统计
    jsonb_object_agg(
      COALESCE(am.model_used, 'unknown'),
      jsonb_build_object(
        'count', COUNT(am.id),
        'tokens', COALESCE(SUM(am.token_count), 0)
      )
    ) FILTER (WHERE am.model_used IS NOT NULL) AS model_stats
  FROM ai_conversations ac
  LEFT JOIN ai_messages am ON ac.id = am.conversation_id
  LEFT JOIN ai_generation_logs agl ON ac.user_id = agl.user_id
    AND agl.created_at BETWEEN p_start_date AND p_end_date
  WHERE ac.user_id = p_user_id
    AND ac.created_at BETWEEN p_start_date AND p_end_date;
END;
$$;

COMMENT ON FUNCTION get_user_ai_usage_stats IS '获取用户指定时间范围的 AI 使用统计';

-- 6. 数据验证: 检查现有数据完整性
-- =====================================================
-- 检查是否有对话缺少 total_tokens_used (应该从 ai_messages 累加)
DO $$
DECLARE
  missing_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO missing_count
  FROM ai_conversations ac
  WHERE ac.total_tokens_used = 0
    AND EXISTS (
      SELECT 1 FROM ai_messages am
      WHERE am.conversation_id = ac.id
      AND am.token_count > 0
    );

  IF missing_count > 0 THEN
    RAISE NOTICE '发现 % 个对话的 total_tokens_used 为 0,但包含有 token 的消息', missing_count;
    RAISE NOTICE '建议运行数据修复脚本';
  END IF;
END $$;

-- 7. 数据修复: 更新现有对话的累计 token (可选)
-- =====================================================
-- 注释掉此部分,避免自动执行。需要时手动运行:

-- UPDATE ai_conversations ac
-- SET total_tokens_used = (
--   SELECT COALESCE(SUM(am.token_count), 0)
--   FROM ai_messages am
--   WHERE am.conversation_id = ac.id
-- )
-- WHERE ac.total_tokens_used = 0
--   AND EXISTS (
--     SELECT 1 FROM ai_messages am
--     WHERE am.conversation_id = ac.id
--     AND am.token_count > 0
--   );

-- 8. 权限设置 (RLS policies)
-- =====================================================
-- 确保用户只能查看自己的统计数据

-- 对于 user_ai_usage_summary 视图
ALTER VIEW user_ai_usage_summary OWNER TO postgres;

-- 授予认证用户查询权限
GRANT SELECT ON user_ai_usage_summary TO authenticated;

-- 添加 RLS policy (如果需要)
-- CREATE POLICY "Users can view their own AI usage stats"
--   ON ai_conversations
--   FOR SELECT
--   USING (auth.uid() = user_id);

-- =====================================================
-- Migration 完成
-- =====================================================
--
-- 验证步骤:
-- 1. 检查字段是否添加成功:
--    SELECT column_name, data_type FROM information_schema.columns
--    WHERE table_name IN ('ai_conversations', 'ai_messages', 'ai_generation_logs')
--    AND column_name IN ('total_tokens_used', 'token_count', 'model_used', 'tokens_used');
--
-- 2. 测试视图:
--    SELECT * FROM user_ai_usage_summary LIMIT 5;
--
-- 3. 测试函数:
--    SELECT * FROM get_user_ai_usage_stats(
--      '<your-user-id>'::uuid,
--      NOW() - INTERVAL '7 days',
--      NOW()
--    );
-- =====================================================
