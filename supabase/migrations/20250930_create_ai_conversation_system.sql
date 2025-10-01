-- ============================================================================
-- AI 对话系统数据表
-- 创建时间: 2025-09-30
-- 功能: 支持 AI 对话、上下文管理、消息历史

-- ============================================================================
-- 表1: ai_conversations - AI 对话会话表
-- ============================================================================
CREATE TABLE IF NOT EXISTS ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,

  -- 对话基本信息
  title TEXT NOT NULL,

  -- 统计信息
  last_message_at TIMESTAMPTZ,
  message_count INTEGER DEFAULT 0,
  total_tokens_used INTEGER DEFAULT 0,

  -- 元数据
  metadata JSONB DEFAULT '{}'::jsonb,

  -- 时间戳
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 表2: ai_messages - AI 对话消息表
-- ============================================================================
CREATE TABLE IF NOT EXISTS ai_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,

  -- 消息内容
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,

  -- 统计信息
  token_count INTEGER,

  -- 上下文快照（用于审计和回溯）
  context_snapshot JSONB,

  -- 模型信息
  model_used TEXT,

  -- 元数据（温度、max_tokens 等）
  metadata JSONB DEFAULT '{}'::jsonb,

  -- 时间戳
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 表3: ai_conversation_contexts - 对话上下文关联表
-- ============================================================================
CREATE TABLE IF NOT EXISTS ai_conversation_contexts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,

  -- 上下文类型和 ID
  context_type TEXT NOT NULL CHECK (context_type IN ('project', 'task')),
  context_id UUID NOT NULL,

  -- 上下文快照（用于审计）
  context_snapshot JSONB,

  -- 时间戳
  added_at TIMESTAMPTZ DEFAULT NOW(),

  -- 唯一约束：同一个对话中，同一个上下文只能添加一次
  UNIQUE(conversation_id, context_type, context_id)
);

-- ============================================================================
-- 创建索引
-- ============================================================================

-- ai_conversations 索引
CREATE INDEX IF NOT EXISTS idx_ai_conversations_user
  ON ai_conversations(user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_conversations_last_message
  ON ai_conversations(last_message_at DESC NULLS LAST);

-- ai_messages 索引
CREATE INDEX IF NOT EXISTS idx_ai_messages_conversation
  ON ai_messages(conversation_id, created_at);

CREATE INDEX IF NOT EXISTS idx_ai_messages_role
  ON ai_messages(conversation_id, role);

-- ai_conversation_contexts 索引
CREATE INDEX IF NOT EXISTS idx_ai_contexts_conversation
  ON ai_conversation_contexts(conversation_id);

CREATE INDEX IF NOT EXISTS idx_ai_contexts_lookup
  ON ai_conversation_contexts(context_type, context_id);

-- ============================================================================
-- 创建触发器：自动更新 updated_at
-- ============================================================================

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

-- ============================================================================
-- 创建触发器：自动更新对话统计信息
-- ============================================================================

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
-- RLS 策略（Row Level Security）
-- ============================================================================

-- 启用 RLS
ALTER TABLE ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_conversation_contexts ENABLE ROW LEVEL SECURITY;

-- ai_conversations 策略
CREATE POLICY "用户可以查看自己的对话"
    ON ai_conversations FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "用户可以创建自己的对话"
    ON ai_conversations FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "用户可以更新自己的对话"
    ON ai_conversations FOR UPDATE
    USING (auth.uid() = user_id);

CREATE POLICY "用户可以删除自己的对话"
    ON ai_conversations FOR DELETE
    USING (auth.uid() = user_id);

-- ai_messages 策略
CREATE POLICY "用户可以查看自己对话的消息"
    ON ai_messages FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM ai_conversations
            WHERE id = ai_messages.conversation_id
            AND user_id = auth.uid()
        )
    );

CREATE POLICY "用户可以在自己的对话中添加消息"
    ON ai_messages FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM ai_conversations
            WHERE id = conversation_id
            AND user_id = auth.uid()
        )
    );

-- ai_conversation_contexts 策略
CREATE POLICY "用户可以查看自己对话的上下文"
    ON ai_conversation_contexts FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM ai_conversations
            WHERE id = ai_conversation_contexts.conversation_id
            AND user_id = auth.uid()
        )
    );

CREATE POLICY "用户可以为自己的对话添加上下文"
    ON ai_conversation_contexts FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM ai_conversations
            WHERE id = conversation_id
            AND user_id = auth.uid()
        )
    );

CREATE POLICY "用户可以删除自己对话的上下文"
    ON ai_conversation_contexts FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM ai_conversations
            WHERE id = ai_conversation_contexts.conversation_id
            AND user_id = auth.uid()
        )
    );

-- ============================================================================
-- 添加注释
-- ============================================================================

COMMENT ON TABLE ai_conversations IS 'AI 对话会话表，存储对话的基本信息和统计数据';
COMMENT ON TABLE ai_messages IS 'AI 对话消息表，存储用户和 AI 的消息内容';
COMMENT ON TABLE ai_conversation_contexts IS 'AI 对话上下文关联表，记录对话使用的项目和任务上下文';

COMMENT ON COLUMN ai_conversations.title IS '对话标题，通常从第一条消息自动生成';
COMMENT ON COLUMN ai_conversations.message_count IS '消息数量，通过触发器自动更新';
COMMENT ON COLUMN ai_conversations.total_tokens_used IS '总 token 使用量，通过触发器自动更新';

COMMENT ON COLUMN ai_messages.context_snapshot IS '消息发送时的上下文快照，用于审计和回溯';
COMMENT ON COLUMN ai_messages.model_used IS '使用的 AI 模型名称，如 google/gemini-2.5-flash';

COMMENT ON COLUMN ai_conversation_contexts.context_snapshot IS '上下文添加时的快照，用于审计';

-- ============================================================================
-- 完成提示
-- ============================================================================

SELECT '✅ AI 对话系统数据表创建完成！' AS status;
SELECT
    '📊 统计信息：' AS info,
    (SELECT COUNT(*) FROM ai_conversations) AS conversations,
    (SELECT COUNT(*) FROM ai_messages) AS messages,
    (SELECT COUNT(*) FROM ai_conversation_contexts) AS contexts;