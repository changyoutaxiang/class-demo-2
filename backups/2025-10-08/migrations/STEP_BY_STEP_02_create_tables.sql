-- ============================================================================
-- 步骤 2: 创建数据表
-- 请在 Supabase SQL Editor 中执行此文件
-- ============================================================================

-- 表1: ai_conversations（对话会话表）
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

-- 表2: ai_messages（对话消息表）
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

-- 表3: ai_conversation_contexts（上下文关联表）
CREATE TABLE ai_conversation_contexts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
  context_type TEXT NOT NULL CHECK (context_type IN ('project', 'task')),
  context_id UUID NOT NULL,
  context_snapshot JSONB,
  added_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(conversation_id, context_type, context_id)
);

-- 完成
SELECT '✅ 步骤 2 完成：表创建成功' AS status;
SELECT
  (SELECT COUNT(*) FROM information_schema.tables WHERE table_name = 'ai_conversations') as conversations_table,
  (SELECT COUNT(*) FROM information_schema.tables WHERE table_name = 'ai_messages') as messages_table,
  (SELECT COUNT(*) FROM information_schema.tables WHERE table_name = 'ai_conversation_contexts') as contexts_table;
