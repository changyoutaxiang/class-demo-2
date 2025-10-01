-- ============================================================================
-- 步骤 5: 启用 RLS 并创建策略
-- 请在 Supabase SQL Editor 中执行此文件
-- ============================================================================

-- 启用 RLS
ALTER TABLE ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_conversation_contexts ENABLE ROW LEVEL SECURITY;

-- ai_conversations 的 RLS 策略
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

-- ai_messages 的 RLS 策略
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

-- ai_conversation_contexts 的 RLS 策略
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

-- 完成
SELECT '✅ 步骤 5 完成：RLS 策略创建成功' AS status;
