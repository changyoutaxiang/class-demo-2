-- 简化的AI表创建脚本 - 分步骤执行
-- 如果遇到错误，请停止并告诉我哪一步失败了

-- 第1步：创建基本表结构
-- ============================================================================

-- 1. AI对话会话表
CREATE TABLE IF NOT EXISTS ai_conversations (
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

-- 2. AI对话消息表
CREATE TABLE IF NOT EXISTS ai_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  token_count INTEGER DEFAULT NULL,
  model_used TEXT DEFAULT NULL,
  context_snapshot JSONB DEFAULT NULL,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. AI生成日志表
CREATE TABLE IF NOT EXISTS ai_generation_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES ai_conversations(id) ON DELETE SET NULL,
  user_input TEXT NOT NULL,
  context_snapshot JSONB DEFAULT NULL,
  generated_structure JSONB DEFAULT NULL,
  generated_content TEXT DEFAULT NULL,
  model_used TEXT NOT NULL DEFAULT 'google/gemini-2.5-flash-preview-09-2025',
  tokens_used JSONB DEFAULT NULL,
  execution_status TEXT DEFAULT 'pending' CHECK (execution_status IN ('pending', 'in_progress', 'completed', 'failed')),
  error_message TEXT DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. AI功能配置表 - 确保有user_id字段
CREATE TABLE IF NOT EXISTS ai_feature_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  feature_key TEXT NOT NULL,
  feature_name TEXT NOT NULL,
  description TEXT,
  category TEXT DEFAULT 'general',
  enabled BOOLEAN DEFAULT true,
  model_name TEXT DEFAULT 'google/gemini-2.5-flash-preview-09-2025',
  temperature DECIMAL(3,2) DEFAULT 0.7,
  max_tokens INTEGER DEFAULT 2000,
  system_prompt TEXT,
  user_prompt_template TEXT,
  usage_count INTEGER DEFAULT 0,
  last_used_at TIMESTAMPTZ DEFAULT NULL,
  version INTEGER DEFAULT 1,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. AI可用模型表
CREATE TABLE IF NOT EXISTS ai_available_models (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  model_name TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  provider TEXT NOT NULL,
  model_type TEXT NOT NULL CHECK (model_type IN ('flagship', 'fast', 'reasoning')),
  input_price_per_million DECIMAL(10,6) DEFAULT 0.0,
  output_price_per_million DECIMAL(10,6) DEFAULT 0.0,
  max_tokens INTEGER DEFAULT 4000,
  supports_json BOOLEAN DEFAULT false,
  supports_tools BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  is_free BOOLEAN DEFAULT false,
  description TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 第2步：验证表创建
-- ============================================================================

-- 验证所有表是否创建成功
SELECT
    'Tables Created' as status,
    COUNT(*) as count,
    STRING_AGG(table_name, ', ') as created_tables
FROM information_schema.tables
WHERE table_name LIKE 'ai_%' AND table_schema = 'public';

-- 验证列是否存在
SELECT
    'ai_conversations columns' as table_name,
    COUNT(*) as column_count,
    STRING_AGG(column_name, ', ') as columns
FROM information_schema.columns
WHERE table_name = 'ai_conversations' AND table_schema = 'public'
GROUP BY 'ai_conversations columns'
UNION ALL
SELECT
    'ai_messages columns' as table_name,
    COUNT(*) as column_count,
    STRING_AGG(column_name, ', ') as columns
FROM information_schema.columns
WHERE table_name = 'ai_messages' AND table_schema = 'public'
GROUP BY 'ai_messages columns'
UNION ALL
SELECT
    'ai_generation_logs columns' as table_name,
    COUNT(*) as column_count,
    STRING_AGG(column_name, ', ') as columns
FROM information_schema.columns
WHERE table_name = 'ai_generation_logs' AND table_schema = 'public'
GROUP BY 'ai_generation_logs columns'
UNION ALL
SELECT
    'ai_feature_configs columns' as table_name,
    COUNT(*) as column_count,
    STRING_AGG(column_name, ', ') as columns
FROM information_schema.columns
WHERE table_name = 'ai_feature_configs' AND table_schema = 'public'
GROUP BY 'ai_feature_configs columns'
UNION ALL
SELECT
    'ai_available_models columns' as table_name,
    COUNT(*) as column_count,
    STRING_AGG(column_name, ', ') as columns
FROM information_schema.columns
WHERE table_name = 'ai_available_models' AND table_schema = 'public'
GROUP BY 'ai_available_models columns';

-- 如果这一步成功，请告诉我，然后我们继续创建索引和策略。