-- AI使用统计相关表创建和修复脚本
-- 执行此SQL来确保所有必要的表都存在且结构正确

-- ============================================================================
-- 1. AI对话会话表 (ai_conversations)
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
-- 2. AI对话消息表 (ai_messages)
-- ============================================================================
CREATE TABLE IF NOT EXISTS ai_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,

  -- 消息内容
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,

  -- 统计信息
  token_count INTEGER DEFAULT NULL,

  -- 模型信息
  model_used TEXT DEFAULT NULL,

  -- 上下文快照（用于审计和回溯）
  context_snapshot JSONB DEFAULT NULL,

  -- 元数据（温度、max_tokens 等）
  metadata JSONB DEFAULT '{}'::jsonb,

  -- 时间戳
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 3. AI生成日志表 (ai_generation_logs)
-- ============================================================================
CREATE TABLE IF NOT EXISTS ai_generation_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES ai_conversations(id) ON DELETE SET NULL,

  -- 输入信息
  user_input TEXT NOT NULL,
  context_snapshot JSONB DEFAULT NULL,

  -- 生成内容
  generated_structure JSONB DEFAULT NULL,
  generated_content TEXT DEFAULT NULL,

  -- 模型和统计信息
  model_used TEXT NOT NULL DEFAULT 'google/gemini-2.5-flash-preview-09-2025',
  tokens_used JSONB DEFAULT NULL, -- {input: number, output: number, total: number}

  -- 执行状态
  execution_status TEXT DEFAULT 'pending' CHECK (execution_status IN ('pending', 'in_progress', 'completed', 'failed')),
  error_message TEXT DEFAULT NULL,

  -- 时间戳
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 4. AI功能配置表 (ai_feature_configs)
-- ============================================================================
CREATE TABLE IF NOT EXISTS ai_feature_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,

  -- 功能信息
  feature_key TEXT NOT NULL UNIQUE,
  feature_name TEXT NOT NULL,
  description TEXT,
  category TEXT DEFAULT 'general',

  -- 模型配置
  enabled BOOLEAN DEFAULT true,
  model_name TEXT DEFAULT 'google/gemini-2.5-flash-preview-09-2025',
  temperature DECIMAL(3,2) DEFAULT 0.7,
  max_tokens INTEGER DEFAULT 2000,

  -- 提示词配置
  system_prompt TEXT,
  user_prompt_template TEXT,

  -- 使用统计
  usage_count INTEGER DEFAULT 0,
  last_used_at TIMESTAMPTZ DEFAULT NULL,

  -- 版本控制
  version INTEGER DEFAULT 1,
  is_active BOOLEAN DEFAULT true,

  -- 时间戳
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 5. AI可用模型表 (ai_available_models)
-- ============================================================================
CREATE TABLE IF NOT EXISTS ai_available_models (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- 模型信息
  model_name TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  provider TEXT NOT NULL,

  -- 模型类型
  model_type TEXT NOT NULL CHECK (model_type IN ('flagship', 'fast', 'reasoning')),

  -- 定价信息 (每百万tokens的美元价格)
  input_price_per_million DECIMAL(10,6) DEFAULT 0.0,
  output_price_per_million DECIMAL(10,6) DEFAULT 0.0,

  -- 配额限制
  max_tokens INTEGER DEFAULT 4000,
  supports_json BOOLEAN DEFAULT false,
  supports_tools BOOLEAN DEFAULT false,

  -- 状态
  is_active BOOLEAN DEFAULT true,
  is_free BOOLEAN DEFAULT false,

  -- 元数据
  description TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,

  -- 时间戳
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 6. 创建索引 (安全创建，先检查表和列是否存在)
-- ============================================================================

-- 使用 DO 块安全地创建索引
DO $$
BEGIN
    -- ai_conversations 索引
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'ai_conversations' AND table_schema = 'public') THEN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ai_conversations' AND column_name = 'user_id' AND table_schema = 'public') THEN
            EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_conversations_user ON ai_conversations(user_id, updated_at DESC)';
        END IF;
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ai_conversations' AND column_name = 'last_message_at' AND table_schema = 'public') THEN
            EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_conversations_last_message ON ai_conversations(last_message_at DESC NULLS LAST)';
        END IF;
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ai_conversations' AND column_name = 'created_at' AND table_schema = 'public') THEN
            EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_conversations_created_at ON ai_conversations(created_at DESC)';
        END IF;
    END IF;

    -- ai_messages 索引
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'ai_messages' AND table_schema = 'public') THEN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ai_messages' AND column_name = 'conversation_id' AND table_schema = 'public') THEN
            EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_messages_conversation ON ai_messages(conversation_id, created_at)';
        END IF;
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ai_messages' AND column_name = 'role' AND table_schema = 'public') THEN
            EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_messages_role ON ai_messages(conversation_id, role)';
        END IF;
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ai_messages' AND column_name = 'model_used' AND table_schema = 'public') THEN
            EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_messages_model ON ai_messages(model_used)';
        END IF;
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ai_messages' AND column_name = 'created_at' AND table_schema = 'public') THEN
            EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_messages_created_at ON ai_messages(created_at DESC)';
        END IF;
    END IF;

    -- ai_generation_logs 索引
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'ai_generation_logs' AND table_schema = 'public') THEN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ai_generation_logs' AND column_name = 'user_id' AND table_schema = 'public') THEN
            EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_generation_logs_user ON ai_generation_logs(user_id, created_at DESC)';
        END IF;
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ai_generation_logs' AND column_name = 'conversation_id' AND table_schema = 'public') THEN
            EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_generation_logs_conversation ON ai_generation_logs(conversation_id)';
        END IF;
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ai_generation_logs' AND column_name = 'execution_status' AND table_schema = 'public') THEN
            EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_generation_logs_status ON ai_generation_logs(execution_status)';
        END IF;
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ai_generation_logs' AND column_name = 'model_used' AND table_schema = 'public') THEN
            EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_generation_logs_model ON ai_generation_logs(model_used)';
        END IF;
    END IF;

    -- ai_feature_configs 索引
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'ai_feature_configs' AND table_schema = 'public') THEN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ai_feature_configs' AND column_name = 'user_id' AND table_schema = 'public') THEN
            EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_feature_configs_user ON ai_feature_configs(user_id, category)';
        END IF;
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ai_feature_configs' AND column_name = 'enabled' AND table_schema = 'public') THEN
            IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ai_feature_configs' AND column_name = 'is_active' AND table_schema = 'public') THEN
                EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_feature_configs_enabled ON ai_feature_configs(enabled, is_active)';
            END IF;
        END IF;
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ai_feature_configs' AND column_name = 'usage_count' AND table_schema = 'public') THEN
            EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_feature_configs_usage ON ai_feature_configs(usage_count DESC)';
        END IF;
    END IF;

    -- ai_available_models 索引
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'ai_available_models' AND table_schema = 'public') THEN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ai_available_models' AND column_name = 'is_active' AND table_schema = 'public') THEN
            IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ai_available_models' AND column_name = 'model_type' AND table_schema = 'public') THEN
                EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_available_models_active ON ai_available_models(is_active, model_type)';
            END IF;
        END IF;
    END IF;
END $$;

-- ============================================================================
-- 7. 启用行级安全 (RLS)
-- ============================================================================

ALTER TABLE ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_generation_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_feature_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_available_models ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 8. 创建RLS策略 (安全创建，先删除再创建)
-- ============================================================================

-- 使用 DO 块安全地创建RLS策略
DO $$
BEGIN
    -- 删除可能存在的策略，然后重新创建

    -- ai_conversations 策略
    DROP POLICY IF EXISTS "用户可以查看自己的对话" ON ai_conversations;
    DROP POLICY IF EXISTS "用户可以创建自己的对话" ON ai_conversations;
    DROP POLICY IF EXISTS "用户可以更新自己的对话" ON ai_conversations;
    DROP POLICY IF EXISTS "用户可以删除自己的对话" ON ai_conversations;

    CREATE POLICY "用户可以查看自己的对话" ON ai_conversations
        FOR SELECT USING (auth.uid() = user_id);

    CREATE POLICY "用户可以创建自己的对话" ON ai_conversations
        FOR INSERT WITH CHECK (auth.uid() = user_id);

    CREATE POLICY "用户可以更新自己的对话" ON ai_conversations
        FOR UPDATE USING (auth.uid() = user_id);

    CREATE POLICY "用户可以删除自己的对话" ON ai_conversations
        FOR DELETE USING (auth.uid() = user_id);

    -- ai_messages 策略
    DROP POLICY IF EXISTS "用户可以查看自己对话的消息" ON ai_messages;
    DROP POLICY IF EXISTS "用户可以在自己的对话中添加消息" ON ai_messages;

    CREATE POLICY "用户可以查看自己对话的消息" ON ai_messages
        FOR SELECT USING (
            EXISTS (
                SELECT 1 FROM ai_conversations
                WHERE id = ai_messages.conversation_id
                AND user_id = auth.uid()
            )
        );

    CREATE POLICY "用户可以在自己的对话中添加消息" ON ai_messages
        FOR INSERT WITH CHECK (
            EXISTS (
                SELECT 1 FROM ai_conversations
                WHERE id = conversation_id
                AND user_id = auth.uid()
            )
        );

    -- ai_generation_logs 策略
    DROP POLICY IF EXISTS "用户可以查看自己的生成日志" ON ai_generation_logs;
    DROP POLICY IF EXISTS "用户可以创建自己的生成日志" ON ai_generation_logs;

    CREATE POLICY "用户可以查看自己的生成日志" ON ai_generation_logs
        FOR SELECT USING (auth.uid() = user_id);

    CREATE POLICY "用户可以创建自己的生成日志" ON ai_generation_logs
        FOR INSERT WITH CHECK (auth.uid() = user_id);

    -- ai_feature_configs 策略
    DROP POLICY IF EXISTS "用户可以查看自己的功能配置" ON ai_feature_configs;
    DROP POLICY IF EXISTS "用户可以创建自己的功能配置" ON ai_feature_configs;
    DROP POLICY IF EXISTS "用户可以更新自己的功能配置" ON ai_feature_configs;

    CREATE POLICY "用户可以查看自己的功能配置" ON ai_feature_configs
        FOR SELECT USING (auth.uid() = user_id);

    CREATE POLICY "用户可以创建自己的功能配置" ON ai_feature_configs
        FOR INSERT WITH CHECK (auth.uid() = user_id);

    CREATE POLICY "用户可以更新自己的功能配置" ON ai_feature_configs
        FOR UPDATE USING (auth.uid() = user_id);

    -- ai_available_models 策略 (所有人都可以查看)
    DROP POLICY IF EXISTS "所有人都可以查看可用模型" ON ai_available_models;

    CREATE POLICY "所有人都可以查看可用模型" ON ai_available_models
        FOR SELECT USING (true);
END $$;

-- ============================================================================
-- 9. 创建触发器：自动更新 updated_at (安全创建)
-- ============================================================================

-- 更新触发器函数
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 使用 DO 块安全地创建触发器
DO $$
BEGIN
    -- 删除可能存在的触发器，然后重新创建

    -- ai_conversations 触发器
    DROP TRIGGER IF EXISTS trigger_ai_conversations_updated_at ON ai_conversations;
    CREATE TRIGGER trigger_ai_conversations_updated_at
        BEFORE UPDATE ON ai_conversations
        FOR EACH ROW
        EXECUTE FUNCTION update_updated_at_column();

    -- ai_generation_logs 触发器
    DROP TRIGGER IF EXISTS trigger_ai_generation_logs_updated_at ON ai_generation_logs;
    CREATE TRIGGER trigger_ai_generation_logs_updated_at
        BEFORE UPDATE ON ai_generation_logs
        FOR EACH ROW
        EXECUTE FUNCTION update_updated_at_column();

    -- ai_feature_configs 触发器
    DROP TRIGGER IF EXISTS trigger_ai_feature_configs_updated_at ON ai_feature_configs;
    CREATE TRIGGER trigger_ai_feature_configs_updated_at
        BEFORE UPDATE ON ai_feature_configs
        FOR EACH ROW
        EXECUTE FUNCTION update_updated_at_column();

    -- ai_available_models 触发器
    DROP TRIGGER IF EXISTS trigger_ai_available_models_updated_at ON ai_available_models;
    CREATE TRIGGER trigger_ai_available_models_updated_at
        BEFORE UPDATE ON ai_available_models
        FOR EACH ROW
        EXECUTE FUNCTION update_updated_at_column();
END $$;

-- ============================================================================
-- 10. 创建触发器：自动更新对话统计信息 (安全创建)
-- ============================================================================

-- 更新对话统计的触发器函数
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

-- 使用 DO 块安全地创建触发器
DO $$
BEGIN
    -- 删除可能存在的触发器，然后重新创建
    DROP TRIGGER IF EXISTS trigger_update_conversation_stats ON ai_messages;

    CREATE TRIGGER trigger_update_conversation_stats
        AFTER INSERT ON ai_messages
        FOR EACH ROW
        EXECUTE FUNCTION update_conversation_stats_on_message_insert();
END $$;

-- ============================================================================
-- 11. 插入默认的可用模型
-- ============================================================================

INSERT INTO ai_available_models (model_name, display_name, provider, model_type, input_price_per_million, output_price_per_million, max_tokens, is_active, description) VALUES
('deepseek/deepseek-chat-v3.1', 'DeepSeek Chat v3.1', 'DeepSeek', 'flagship', 0.000270, 0.001100, 4000, true, 'DeepSeek 最新的对话模型，性价比高'),
('google/gemini-2.5-flash-preview-09-2025', 'Gemini 2.5 Flash', 'Google', 'fast', 0.000075, 0.000300, 4000, true, 'Google 的快速多模态模型'),
('google/gemini-2.0-flash-exp:free', 'Gemini 2.0 Flash Free', 'Google', 'fast', 0.000000, 0.000000, 4000, true, 'Google 免费版本的 Flash 模型'),
('anthropic/claude-3.5-sonnet', 'Claude 3.5 Sonnet', 'Anthropic', 'flagship', 0.003000, 0.015000, 4000, true, 'Anthropic 的强大对话模型'),
('anthropic/claude-sonnet-4', 'Claude Sonnet 4', 'Anthropic', 'flagship', 0.003000, 0.015000, 4000, true, 'Anthropic 最新的 Sonnet 4 模型'),
('openai/gpt-5-mini', 'GPT-5 Mini', 'OpenAI', 'fast', 0.000150, 0.000600, 4000, true, 'OpenAI 的经济型模型'),
('openai/gpt-5-chat', 'GPT-5 Chat', 'OpenAI', 'flagship', 0.002500, 0.010000, 4000, true, 'OpenAI 的旗舰对话模型'),
('openai/gpt-5', 'GPT-5', 'OpenAI', 'flagship', 0.002500, 0.010000, 4000, true, 'OpenAI 最新的 GPT-5 模型')
ON CONFLICT (model_name) DO NOTHING;

-- ============================================================================
-- 12. 插入默认的AI功能配置 (安全插入，避免用户ID冲突)
-- ============================================================================

-- 由于ai_feature_configs表有user_id和feature_key的复合约束，
-- 我们需要为特定用户插入默认配置，或者创建不带user_id的模板
-- 这里我们创建一个不带user_id的模板配置

INSERT INTO ai_feature_configs (feature_key, feature_name, description, category, enabled, model_name, temperature, max_tokens, system_prompt, user_prompt_template, user_id)
SELECT
    'project_generation',
    '项目生成',
    '从用户描述生成完整的项目结构和任务分解',
    'project',
    true,
    'deepseek/deepseek-chat-v3.1',
    0.7,
    2000,
    '你是一个专业的项目管理助手，帮助用户从零开始创建项目。请根据用户的输入，生成详细的项目结构、任务分解和实施计划。',
    '请帮助我创建一个项目。项目描述：{user_input}',
    '00000000-0000-0000-0000-000000000000'  -- 临时占位符
WHERE NOT EXISTS (SELECT 1 FROM ai_feature_configs WHERE feature_key = 'project_generation');

INSERT INTO ai_feature_configs (feature_key, feature_name, description, category, enabled, model_name, temperature, max_tokens, system_prompt, user_prompt_template, user_id)
SELECT
    'task_decomposition',
    '任务分解',
    '将大型任务分解为可执行的子任务',
    'task',
    true,
    'deepseek/deepseek-chat-v3.1',
    0.5,
    2000,
    '你是一个专业的任务分解专家，擅长将复杂的大型任务分解为清晰、可执行的子任务。',
    '请帮我分解以下任务：{task_description}',
    '00000000-0000-0000-0000-000000000000'  -- 临时占位符
WHERE NOT EXISTS (SELECT 1 FROM ai_feature_configs WHERE feature_key = 'task_decomposition');

INSERT INTO ai_feature_configs (feature_key, feature_name, description, category, enabled, model_name, temperature, max_tokens, system_prompt, user_prompt_template, user_id)
SELECT
    'markdown_generation',
    'Markdown生成',
    '生成结构化的Markdown文档',
    'content',
    true,
    'google/gemini-2.5-flash-preview-09-2025',
    0.3,
    2000,
    '你是一个专业的技术文档写手，擅长生成清晰、结构化的Markdown文档。',
    '请为以下内容生成Markdown文档：{content}',
    '00000000-0000-0000-0000-000000000000'  -- 临时占位符
WHERE NOT EXISTS (SELECT 1 FROM ai_feature_configs WHERE feature_key = 'markdown_generation');

INSERT INTO ai_feature_configs (feature_key, feature_name, description, category, enabled, model_name, temperature, max_tokens, system_prompt, user_prompt_template, user_id)
SELECT
    'data_analysis',
    '数据分析',
    '分析数据并提供洞察和建议',
    'analysis',
    true,
    'anthropic/claude-3.5-sonnet',
    0.5,
    3000,
    '你是一个专业的数据分析师，擅长从数据中发现模式和洞察，并提供可行的建议。',
    '请分析以下数据：{data}',
    '00000000-0000-0000-0000-000000000000'  -- 临时占位符
WHERE NOT EXISTS (SELECT 1 FROM ai_feature_configs WHERE feature_key = 'data_analysis');

INSERT INTO ai_feature_configs (feature_key, feature_name, description, category, enabled, model_name, temperature, max_tokens, system_prompt, user_prompt_template, user_id)
SELECT
    'brainstorming',
    '创意头脑风暴',
    '帮助用户进行创意思考和头脑风暴',
    'creative',
    true,
    'anthropic/claude-sonnet-4',
    0.8,
    2000,
    '你是一个创意顾问，擅长帮助用户进行头脑风暴，生成创新的想法和解决方案。',
    '让我们来头脑风暴关于：{topic}',
    '00000000-0000-0000-0000-000000000000'  -- 临时占位符
WHERE NOT EXISTS (SELECT 1 FROM ai_feature_configs WHERE feature_key = 'brainstorming');

-- ============================================================================
-- 完成
-- ============================================================================

SELECT '✅ AI相关表创建和配置完成！' AS status;
SELECT
    'ai_conversations' as table_1,
    'ai_messages' as table_2,
    'ai_generation_logs' as table_3,
    'ai_feature_configs' as table_4,
    'ai_available_models' as table_5;