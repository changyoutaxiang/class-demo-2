-- ============================================================================
-- 步骤 1: 清理旧数据
-- 请在 Supabase SQL Editor 中执行此文件
-- ============================================================================

-- 删除旧的策略
DROP POLICY IF EXISTS "用户可以查看自己的对话" ON ai_conversations;
DROP POLICY IF EXISTS "用户可以创建自己的对话" ON ai_conversations;
DROP POLICY IF EXISTS "用户可以更新自己的对话" ON ai_conversations;
DROP POLICY IF EXISTS "用户可以删除自己的对话" ON ai_conversations;

DROP POLICY IF EXISTS "用户可以查看自己对话的消息" ON ai_messages;
DROP POLICY IF EXISTS "用户可以在自己的对话中添加消息" ON ai_messages;

DROP POLICY IF EXISTS "用户可以查看自己对话的上下文" ON ai_conversation_contexts;
DROP POLICY IF EXISTS "用户可以为自己的对话添加上下文" ON ai_conversation_contexts;
DROP POLICY IF EXISTS "用户可以删除自己对话的上下文" ON ai_conversation_contexts;

-- 删除旧的触发器
DROP TRIGGER IF EXISTS trigger_update_ai_conversation_updated_at ON ai_conversations;
DROP TRIGGER IF EXISTS trigger_update_conversation_stats ON ai_messages;

-- 删除旧的函数
DROP FUNCTION IF EXISTS update_ai_conversation_updated_at();
DROP FUNCTION IF EXISTS update_conversation_stats_on_message_insert();

-- 删除旧表
DROP TABLE IF EXISTS ai_conversation_contexts CASCADE;
DROP TABLE IF EXISTS ai_messages CASCADE;
DROP TABLE IF EXISTS ai_conversations CASCADE;

-- 完成
SELECT '✅ 步骤 1 完成：清理成功' AS status;
