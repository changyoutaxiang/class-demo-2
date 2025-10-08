-- ============================================================================
-- 步骤 4: 创建触发器和函数
-- 请在 Supabase SQL Editor 中执行此文件
-- ============================================================================

-- 函数1: 自动更新 updated_at
CREATE OR REPLACE FUNCTION update_ai_conversation_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 触发器1
CREATE TRIGGER trigger_update_ai_conversation_updated_at
    BEFORE UPDATE ON ai_conversations
    FOR EACH ROW
    EXECUTE FUNCTION update_ai_conversation_updated_at();

-- 函数2: 自动更新对话统计
CREATE OR REPLACE FUNCTION update_conversation_stats_on_message_insert()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE ai_conversations
    SET
        message_count = message_count + 1,
        last_message_at = NEW.created_at,
        total_tokens_used = total_tokens_used + COALESCE(NEW.token_count, 0)
    WHERE id = NEW.conversation_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 触发器2
CREATE TRIGGER trigger_update_conversation_stats
    AFTER INSERT ON ai_messages
    FOR EACH ROW
    EXECUTE FUNCTION update_conversation_stats_on_message_insert();

-- 完成
SELECT '✅ 步骤 4 完成：触发器创建成功' AS status;
