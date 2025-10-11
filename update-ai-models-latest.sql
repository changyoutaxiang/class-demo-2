-- 更新为最新的AI模型
-- 删除所有现有模型，插入最新的6个模型

-- 第1步：删除所有现有模型
DELETE FROM ai_available_models;

-- 第2步：插入最新的模型配置
INSERT INTO ai_available_models (
  model_id, model_name, provider, category, description, context_window,
  input_cost_per_1m, output_cost_per_1m, is_active, sort_order, metadata
) VALUES
-- 1. Anthropic Claude Sonnet 4.5 - 旗舰
('anthropic/claude-sonnet-4.5', 'Claude Sonnet 4.5', 'Anthropic', 'flagship',
 'Anthropic最新旗舰模型，支持复杂推理和长文本处理', 200000,
 3.000000, 15.000000, true, 1, '{"version": "4.5", "release_date": "2025-01-07"}'),

-- 2. DeepSeek V3.2 Experimental - 经济
('deepseek/deepseek-v3.2-exp', 'DeepSeek V3.2 Experimental', 'DeepSeek', 'fast',
 'DeepSeek最新实验模型，经济实惠，中文能力强', 128000,
 0.270000, 1.100000, true, 2, '{"version": "v3.2-exp", "experimental": true}'),

-- 3. Google Gemini 2.5 Flash Preview - 快速经济
('google/gemini-2.5-flash-preview-09-2025', 'Gemini 2.5 Flash', 'Google', 'fast',
 'Google快速响应模型，成本最优，适合日常任务', 1000000,
 0.075000, 0.300000, true, 3, '{"version": "2.5-flash", "preview": true}'),

-- 4. xAI Grok 4 Fast - 快速经济
('x-ai/grok-4-fast', 'Grok 4 Fast', 'xAI', 'fast',
 'xAI的快速响应模型，适合实时对话和快速推理', 128000,
 0.500000, 1.500000, true, 4, '{"version": "grok-4-fast", "provider": "x-ai"}'),

-- 5. OpenAI GPT-5 - 旗舰
('openai/gpt-5', 'GPT-5', 'OpenAI', 'flagship',
 'OpenAI最新旗舰模型，综合能力最强，适合复杂任务', 128000,
 2.500000, 10.000000, true, 5, '{"version": "5.0", "flagship": true}'),

-- 6. Google Gemini 2.5 Pro - 长上下文推理
('google/gemini-2.5-pro', 'Gemini 2.5 Pro', 'Google', 'reasoning',
 'Google长上下文推理模型，适合复杂分析和文档处理', 2000000,
 1.250000, 4.000000, true, 6, '{"version": "2.5-pro", "context_window": "2M"}');

-- 第3步：验证更新结果
SELECT
  model_id,
  model_name,
  provider,
  category,
  description,
  context_window,
  is_active,
  input_cost_per_1m,
  output_cost_per_1m,
  sort_order
FROM ai_available_models
ORDER BY sort_order;

-- 显示更新统计信息
SELECT
  COUNT(*) as total_models,
  COUNT(CASE WHEN is_active = true THEN 1 END) as active_models,
  COUNT(CASE WHEN category = 'flagship' THEN 1 END) as flagship_models,
  COUNT(CASE WHEN category = 'fast' THEN 1 END) as fast_models,
  COUNT(CASE WHEN category = 'reasoning' THEN 1 END) as reasoning_models,
  STRING_AGG(DISTINCT provider, ', ') as providers
FROM ai_available_models;