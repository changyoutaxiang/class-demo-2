-- ============================================================================
-- 修复 AI 对话系统表结构
-- 如果之前执行出错，使用此脚本修复
-- ============================================================================

-- 删除旧表（如果存在）
DROP TABLE IF EXISTS ai_conversation_contexts CASCADE;
DROP TABLE IF EXISTS ai_messages CASCADE;
DROP TABLE IF EXISTS ai_conversations CASCADE;

-- 删除旧的触发器和函数（如果存在）
DROP TRIGGER IF EXISTS trigger_update_ai_conversation_updated_at ON ai_conversations;
DROP TRIGGER IF EXISTS trigger_update_conversation_stats ON ai_messages;
DROP FUNCTION IF EXISTS update_ai_conversation_updated_at();
DROP FUNCTION IF EXISTS update_conversation_stats_on_message_insert();

-- ============================================================================
-- 重新创建表
-- ============================================================================

-- 表1: ai_conversations
CREATE TABLE ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  last_message_at TIMESTAMPTZ,
  message_count INTEGER DEFAULT 0,
  total_tokens_used INTEGER DEFAULT 0,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 表2: ai_messages
CREATE TABLE ai_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  token_count INTEGER,
  context_snapshot JSONB,
  model_used TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 表3: ai_conversation_contexts
CREATE TABLE ai_conversation_contexts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
  context_type TEXT NOT NULL CHECK (context_type IN ('project', 'task')),
  context_id UUID NOT NULL,
  context_snapshot JSONB,
  added_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(conversation_id, context_type, context_id)
);

-- ============================================================================
-- 创建索引
-- ============================================================================

CREATE INDEX idx_ai_conversations_user ON ai_conversations(user_id, updated_at DESC);
CREATE INDEX idx_ai_conversations_last_message ON ai_conversations(last_message_at DESC NULLS LAST);
CREATE INDEX idx_ai_messages_conversation ON ai_messages(conversation_id, created_at);
CREATE INDEX idx_ai_messages_role ON ai_messages(conversation_id, role);
CREATE INDEX idx_ai_contexts_conversation ON ai_conversation_contexts(conversation_id);
CREATE INDEX idx_ai_contexts_lookup ON ai_conversation_contexts(context_type, context_id);

-- ============================================================================
-- 创建触发器
-- ============================================================================

-- 自动更新 updated_at
CREATE OR REPLACE FUNCTION update_ai_conversation_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_ai_conversation_updated_at
    BEFORE UPDATE ON ai_conversations
    FOR EACH ROW
    EXECUTE FUNCTION update_ai_conversation_updated_at();

-- 自动更新对话统计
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

CREATE TRIGGER trigger_update_conversation_stats
    AFTER INSERT ON ai_messages
    FOR EACH ROW
    EXECUTE FUNCTION update_conversation_stats_on_message_insert();

-- ============================================================================
-- RLS 策略
-- ============================================================================

ALTER TABLE ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_conversation_contexts ENABLE ROW LEVEL SECURITY;

-- ai_conversations 策略
CREATE POLICY "用户可以查看自己的对话" ON ai_conversations FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "用户可以创建自己的对话" ON ai_conversations FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "用户可以更新自己的对话" ON ai_conversations FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "用户可以删除自己的对话" ON ai_conversations FOR DELETE USING (auth.uid() = user_id);

-- ai_messages 策略
CREATE POLICY "用户可以查看自己对话的消息" ON ai_messages FOR SELECT
    USING (EXISTS (SELECT 1 FROM ai_conversations WHERE id = ai_messages.conversation_id AND user_id = auth.uid()));

CREATE POLICY "用户可以在自己的对话中添加消息" ON ai_messages FOR INSERT
    WITH CHECK (EXISTS (SELECT 1 FROM ai_conversations WHERE id = conversation_id AND user_id = auth.uid()));

-- ai_conversation_contexts 策略
CREATE POLICY "用户可以查看自己对话的上下文" ON ai_conversation_contexts FOR SELECT
    USING (EXISTS (SELECT 1 FROM ai_conversations WHERE id = ai_conversation_contexts.conversation_id AND user_id = auth.uid()));

CREATE POLICY "用户可以为自己的对话添加上下文" ON ai_conversation_contexts FOR INSERT
    WITH CHECK (EXISTS (SELECT 1 FROM ai_conversations WHERE id = conversation_id AND user_id = auth.uid()));

CREATE POLICY "用户可以删除自己对话的上下文" ON ai_conversation_contexts FOR DELETE
    USING (EXISTS (SELECT 1 FROM ai_conversations WHERE id = ai_conversation_contexts.conversation_id AND user_id = auth.uid()));

-- ============================================================================
-- 添加注释
-- ============================================================================

COMMENT ON TABLE ai_conversations IS 'AI 对话会话表';
COMMENT ON TABLE ai_messages IS 'AI 对话消息表';
COMMENT ON TABLE ai_conversation_contexts IS 'AI 对话上下文关联表';

-- ============================================================================
-- 完成提示
-- ============================================================================

SELECT '✅ AI 对话系统表修复完成！' AS status;
