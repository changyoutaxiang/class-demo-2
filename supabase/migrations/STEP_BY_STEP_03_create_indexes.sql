-- ============================================================================
-- 步骤 3: 创建索引
-- 请在 Supabase SQL Editor 中执行此文件
-- ============================================================================

-- ai_conversations 索引
CREATE INDEX idx_ai_conversations_user
  ON ai_conversations(user_id, updated_at DESC);

CREATE INDEX idx_ai_conversations_last_message
  ON ai_conversations(last_message_at DESC NULLS LAST);

-- ai_messages 索引
CREATE INDEX idx_ai_messages_conversation
  ON ai_messages(conversation_id, created_at);

CREATE INDEX idx_ai_messages_role
  ON ai_messages(conversation_id, role);

-- ai_conversation_contexts 索引
CREATE INDEX idx_ai_contexts_conversation
  ON ai_conversation_contexts(conversation_id);

CREATE INDEX idx_ai_contexts_lookup
  ON ai_conversation_contexts(context_type, context_id);

-- 完成
SELECT '✅ 步骤 3 完成：索引创建成功' AS status;
