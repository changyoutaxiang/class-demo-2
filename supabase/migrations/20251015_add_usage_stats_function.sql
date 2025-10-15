-- 添加使用统计更新函数
-- 创建日期: 2025-10-15
-- 版本: v1.3
-- 描述: 创建数据库函数用于原子性地更新 AI 功能使用统计

-- ============================================================================
-- 创建使用统计更新函数
-- ============================================================================

CREATE OR REPLACE FUNCTION increment_ai_feature_usage(p_feature_key TEXT)
RETURNS VOID AS $$
BEGIN
  -- 输入验证：防止 SQL 注入和无效输入
  IF p_feature_key IS NULL OR p_feature_key = '' THEN
    RAISE EXCEPTION 'feature_key 不能为空';
  END IF;

  -- 输入验证：限制长度防止潜在攻击
  IF LENGTH(p_feature_key) > 100 THEN
    RAISE EXCEPTION 'feature_key 长度不能超过 100 个字符';
  END IF;

  -- 输入验证：只允许字母、数字、下划线和连字符
  IF p_feature_key !~ '^[a-zA-Z0-9_-]+$' THEN
    RAISE EXCEPTION 'feature_key 只能包含字母、数字、下划线和连字符';
  END IF;

  -- 原子性更新
  UPDATE ai_feature_configs
  SET
    usage_count = COALESCE(usage_count, 0) + 1,
    last_used_at = NOW(),
    updated_at = NOW()
  WHERE feature_key = p_feature_key;

  -- 验证是否更新成功
  IF NOT FOUND THEN
    RAISE WARNING 'feature_key % 不存在或已禁用', p_feature_key;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 添加函数注释
COMMENT ON FUNCTION increment_ai_feature_usage(TEXT) IS '原子性地增加 AI 功能的使用计数并更新最后使用时间';

-- ============================================================================
-- 验证函数
-- ============================================================================

-- 测试函数（可选）
-- SELECT increment_ai_feature_usage('chat');
-- SELECT feature_key, usage_count, last_used_at FROM ai_feature_configs WHERE feature_key = 'chat';
