-- 补充插入缺失的AI模型数据
-- 基于实际表结构：model_id, model_name, provider, category, description, context_window, input_cost_per_1m, output_cost_per_1m, is_active

-- 插入缺失的模型配置
INSERT INTO ai_available_models (
  model_id, model_name, provider, category, description, context_window,
  input_cost_per_1m, output_cost_per_1m, is_active, sort_order, metadata
) VALUES
-- DeepSeek 模型
('deepseek/deepseek-chat-v3.1', 'DeepSeek Chat v3.1', 'DeepSeek', 'fast',
 'DeepSeek的对话模型，支持多种语言，中文能力强', 128000,
 0.270000, 1.100000, true, 10, '{}'),

-- OpenAI GPT-5 Chat
('openai/gpt-5-chat', 'GPT-5 Chat', 'OpenAI', 'flagship',
 'OpenAI的旗舰对话模型，功能强大', 128000,
 2.500000, 10.000000, true, 11, '{}'),

-- Anthropic Claude 模型
('anthropic/claude-3.5-sonnet', 'Claude 3.5 Sonnet', 'Anthropic', 'flagship',
 'Anthropic的高性能模型，适合复杂任务', 200000,
 3.000000, 15.000000, true, 12, '{}'),

('anthropic/claude-sonnet-4', 'Claude Sonnet 4', 'Anthropic', 'flagship',
 'Anthropic的最新一代Sonnet模型', 200000,
 3.000000, 15.000000, true, 13, '{}'),

('anthropic/claude-3-opus', 'Claude 3 Opus', 'Anthropic', 'reasoning',
 'Anthropic的推理模型，适合复杂分析', 200000,
 15.000000, 75.000000, true, 14, '{}')

-- 注意：Google Gemini 模型已经存在，不需要重复插入
ON CONFLICT (model_id) DO UPDATE SET
  model_name = EXCLUDED.model_name,
  provider = EXCLUDED.provider,
  category = EXCLUDED.category,
  description = EXCLUDED.description,
  context_window = EXCLUDED.context_window,
  input_cost_per_1m = EXCLUDED.input_cost_per_1m,
  output_cost_per_1m = EXCLUDED.output_cost_per_1m,
  is_active = EXCLUDED.is_active,
  sort_order = EXCLUDED.sort_order,
  metadata = EXCLUDED.metadata,
  updated_at = NOW();

-- 验证所有模型数据
SELECT
  model_id,
  model_name,
  provider,
  category,
  is_active,
  input_cost_per_1m,
  output_cost_per_1m,
  sort_order
FROM ai_available_models
ORDER BY sort_order, provider, model_name;