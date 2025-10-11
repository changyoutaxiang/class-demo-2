-- 第3步：创建索引 - 提高查询性能
-- ============================================================================

-- 1. ai_conversations 表的索引
CREATE INDEX IF NOT EXISTS idx_ai_conversations_user_id ON ai_conversations(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_conversations_created_at ON ai_conversations(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_conversations_last_message_at ON ai_conversations(last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_conversations_user_created ON ai_conversations(user_id, created_at DESC);

-- 2. ai_messages 表的索引（注意：ai_messages表没有user_id字段，通过conversation_id关联）
CREATE INDEX IF NOT EXISTS idx_ai_messages_conversation_id ON ai_messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_ai_messages_created_at ON ai_messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_messages_role ON ai_messages(role);
CREATE INDEX IF NOT EXISTS idx_ai_messages_model_used ON ai_messages(model_used);
CREATE INDEX IF NOT EXISTS idx_ai_messages_conversation_created ON ai_messages(conversation_id, created_at DESC);

-- 3. ai_generation_logs 表的索引
CREATE INDEX IF NOT EXISTS idx_ai_generation_logs_user_id ON ai_generation_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_generation_logs_conversation_id ON ai_generation_logs(conversation_id);
CREATE INDEX IF NOT EXISTS idx_ai_generation_logs_created_at ON ai_generation_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_generation_logs_model_used ON ai_generation_logs(model_used);
CREATE INDEX IF NOT EXISTS idx_ai_generation_logs_status ON ai_generation_logs(execution_status);
CREATE INDEX IF NOT EXISTS idx_ai_generation_logs_user_created ON ai_generation_logs(user_id, created_at DESC);

-- 4. ai_feature_configs 表的索引
CREATE INDEX IF NOT EXISTS idx_ai_feature_configs_user_id ON ai_feature_configs(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_feature_configs_feature_key ON ai_feature_configs(feature_key);
CREATE INDEX IF NOT EXISTS idx_ai_feature_configs_category ON ai_feature_configs(category);
CREATE INDEX IF NOT EXISTS idx_ai_feature_configs_enabled ON ai_feature_configs(enabled);
CREATE INDEX IF NOT EXISTS idx_ai_feature_configs_user_feature ON ai_feature_configs(user_id, feature_key);

-- 5. ai_available_models 表的索引
CREATE INDEX IF NOT EXISTS idx_ai_available_models_model_name ON ai_available_models(model_name);
CREATE INDEX IF NOT EXISTS idx_ai_available_models_provider ON ai_available_models(provider);
CREATE INDEX IF NOT EXISTS idx_ai_available_models_model_type ON ai_available_models(model_type);
CREATE INDEX IF NOT EXISTS idx_ai_available_models_is_active ON ai_available_models(is_active);
CREATE INDEX IF NOT EXISTS idx_ai_available_models_is_free ON ai_available_models(is_free);

-- ============================================================================
-- 第4步：启用RLS - 行级安全策略
-- ============================================================================

-- 启用所有表的RLS
ALTER TABLE ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_generation_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_feature_configs ENABLE ROW LEVEL SECURITY;
-- ai_available_models 不启用RLS，因为它是全局配置表

-- ============================================================================
-- 第5步：创建RLS策略 - 数据安全
-- ============================================================================

-- 1. ai_conversations 表的策略
DROP POLICY IF EXISTS "用户可以查看自己的对话" ON ai_conversations;
CREATE POLICY "用户可以查看自己的对话" ON ai_conversations
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "用户可以创建自己的对话" ON ai_conversations;
CREATE POLICY "用户可以创建自己的对话" ON ai_conversations
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "用户可以更新自己的对话" ON ai_conversations;
CREATE POLICY "用户可以更新自己的对话" ON ai_conversations
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "用户可以删除自己的对话" ON ai_conversations;
CREATE POLICY "用户可以删除自己的对话" ON ai_conversations
  FOR DELETE USING (auth.uid() = user_id);

-- 2. ai_messages 表的策略（通过conversation_id间接控制）
DROP POLICY IF EXISTS "用户可以查看自己对话的消息" ON ai_messages;
CREATE POLICY "用户可以查看自己对话的消息" ON ai_messages
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM ai_conversations
      WHERE id = conversation_id
      AND user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "用户可以创建自己对话的消息" ON ai_messages;
CREATE POLICY "用户可以创建自己对话的消息" ON ai_messages
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM ai_conversations
      WHERE id = conversation_id
      AND user_id = auth.uid()
    )
  );

-- 3. ai_generation_logs 表的策略
DROP POLICY IF EXISTS "用户可以查看自己的生成日志" ON ai_generation_logs;
CREATE POLICY "用户可以查看自己的生成日志" ON ai_generation_logs
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "用户可以创建自己的生成日志" ON ai_generation_logs;
CREATE POLICY "用户可以创建自己的生成日志" ON ai_generation_logs
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "用户可以更新自己的生成日志" ON ai_generation_logs;
CREATE POLICY "用户可以更新自己的生成日志" ON ai_generation_logs
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "用户可以删除自己的生成日志" ON ai_generation_logs;
CREATE POLICY "用户可以删除自己的生成日志" ON ai_generation_logs
  FOR DELETE USING (auth.uid() = user_id);

-- 4. ai_feature_configs 表的策略
DROP POLICY IF EXISTS "用户可以查看自己的功能配置" ON ai_feature_configs;
CREATE POLICY "用户可以查看自己的功能配置" ON ai_feature_configs
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "用户可以创建自己的功能配置" ON ai_feature_configs;
CREATE POLICY "用户可以创建自己的功能配置" ON ai_feature_configs
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "用户可以更新自己的功能配置" ON ai_feature_configs;
CREATE POLICY "用户可以更新自己的功能配置" ON ai_feature_configs
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "用户可以删除自己的功能配置" ON ai_feature_configs;
CREATE POLICY "用户可以删除自己的功能配置" ON ai_feature_configs
  FOR DELETE USING (auth.uid() = user_id);

-- ============================================================================
-- 第6步：创建触发器 - 自动更新时间戳
-- ============================================================================

-- 创建更新时间戳函数
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- 为需要的表创建触发器
DROP TRIGGER IF EXISTS update_ai_conversations_updated_at ON ai_conversations;
CREATE TRIGGER update_ai_conversations_updated_at
  BEFORE UPDATE ON ai_conversations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_ai_generation_logs_updated_at ON ai_generation_logs;
CREATE TRIGGER update_ai_generation_logs_updated_at
  BEFORE UPDATE ON ai_generation_logs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_ai_feature_configs_updated_at ON ai_feature_configs;
CREATE TRIGGER update_ai_feature_configs_updated_at
  BEFORE UPDATE ON ai_feature_configs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_ai_available_models_updated_at ON ai_available_models;
CREATE TRIGGER update_ai_available_models_updated_at
  BEFORE UPDATE ON ai_available_models
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- 第7步：验证创建结果
-- ============================================================================

-- 验证索引创建
SELECT
    schemaname,
    tablename,
    indexname,
    indexdef
FROM pg_indexes
WHERE tablename LIKE 'ai_%'
  AND schemaname = 'public'
ORDER BY tablename, indexname;

-- 验证RLS启用状态
SELECT
    schemaname,
    tablename,
    rowsecurity,
    forcerlspolicy
FROM pg_tables
WHERE tablename LIKE 'ai_%'
  AND schemaname = 'public'
ORDER BY tablename;

-- 验证策略创建
SELECT
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual
FROM pg_policies
WHERE tablename LIKE 'ai_%'
  AND schemaname = 'public'
ORDER BY tablename, policyname;

-- 验证触发器创建
SELECT
    event_object_table,
    trigger_name,
    action_timing,
    action_orientation,
    action_condition,
    action_statement
FROM information_schema.triggers
WHERE event_object_table LIKE 'ai_%'
ORDER BY event_object_table, trigger_name;

-- ============================================================================
-- 第8步：插入默认AI模型数据
-- ============================================================================

-- 插入常用的AI模型配置
INSERT INTO ai_available_models (
  model_name, display_name, provider, model_type,
  input_price_per_million, output_price_per_million,
  max_tokens, supports_json, supports_tools,
  is_active, is_free, description
) VALUES
-- DeepSeek 模型
('deepseek/deepseek-chat-v3.1', 'DeepSeek Chat v3.1', 'DeepSeek', 'fast',
 0.00027, 0.00110, 4000, true, true, true, false,
 'DeepSeek的对话模型，支持多种语言，中文能力强'),

-- Google Gemini 模型
('google/gemini-2.5-flash-preview-09-2025', 'Gemini 2.5 Flash', 'Google', 'fast',
 0.000075, 0.00030, 4000, true, true, true, true,
 'Google的快速响应模型，支持实时对话'),

('google/gemini-2.0-flash-exp:free', 'Gemini 2.0 Flash (Free)', 'Google', 'fast',
 0.0, 0.0, 4000, true, true, true, true,
 'Google的免费模型，适合测试和轻度使用'),

-- OpenAI 模型
('openai/gpt-5-mini', 'GPT-5 Mini', 'OpenAI', 'fast',
 0.00015, 0.00060, 4000, true, true, true, false,
 'OpenAI的轻量级模型，速度快，成本低'),

('openai/gpt-5-chat', 'GPT-5 Chat', 'OpenAI', 'flagship',
 0.00250, 0.01000, 4000, true, true, true, false,
 'OpenAI的旗舰对话模型，功能强大'),

-- Anthropic Claude 模型
('anthropic/claude-3.5-sonnet', 'Claude 3.5 Sonnet', 'Anthropic', 'flagship',
 0.00300, 0.01500, 4000, true, true, true, false,
 'Anthropic的高性能模型，适合复杂任务'),

('anthropic/claude-sonnet-4', 'Claude Sonnet 4', 'Anthropic', 'flagship',
 0.00300, 0.01500, 4000, true, true, true, false,
 'Anthropic的最新一代Sonnet模型'),

-- 其他模型
('anthropic/claude-3-opus', 'Claude 3 Opus', 'Anthropic', 'reasoning',
 0.01500, 0.07500, 4000, true, true, true, false,
 'Anthropic的推理模型，适合复杂分析')

ON CONFLICT (model_name) DO UPDATE SET
  display_name = EXCLUDED.display_name,
  provider = EXCLUDED.provider,
  model_type = EXCLUDED.model_type,
  input_price_per_million = EXCLUDED.input_price_per_million,
  output_price_per_million = EXCLUDED.output_price_per_million,
  max_tokens = EXCLUDED.max_tokens,
  supports_json = EXCLUDED.supports_json,
  supports_tools = EXCLUDED.supports_tools,
  is_active = EXCLUDED.is_active,
  is_free = EXCLUDED.is_free,
  description = EXCLUDED.description,
  updated_at = NOW();

-- 验证模型数据插入
SELECT
  model_name,
  display_name,
  provider,
  model_type,
  is_active,
  is_free,
  input_price_per_million,
  output_price_per_million
FROM ai_available_models
ORDER BY provider, model_type, model_name;

-- 完成！所有AI表结构、索引、策略和默认数据已创建完成。