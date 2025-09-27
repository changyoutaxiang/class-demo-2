-- ============================================================================
-- AI配置管理系统 - 第2部分：插入初始数据
-- 执行步骤：在第1部分执行成功后，复制此文件到 Supabase SQL Editor 执行
-- ============================================================================

-- ============================================================================
-- 插入AI模型库数据（9个常用模型）
-- ============================================================================

INSERT INTO ai_available_models (model_id, model_name, provider, category, description, context_window, input_cost_per_1m, output_cost_per_1m, sort_order) VALUES
('google/gemini-2.5-flash-preview-09-2025', 'Gemini 2.5 Flash', 'Google', 'fast', '极速响应，1M上下文，成本最优', 1000000, 0.075, 0.30, 1),
('google/gemini-2.0-flash-exp:free', 'Gemini 2.0 Flash (Free)', 'Google', 'fast', '免费快速模型，适合简单任务', 1000000, 0.0, 0.0, 2),
('openai/gpt-5-mini', 'GPT-5 Mini', 'OpenAI', 'fast', '轻量级GPT-5，快速且经济', 128000, 0.15, 0.60, 3),
('openai/gpt-5-chat', 'GPT-5 Chat', 'OpenAI', 'flagship', 'OpenAI旗舰模型，最强综合能力', 128000, 2.50, 10.00, 4),
('openai/gpt-5', 'GPT-5', 'OpenAI', 'flagship', 'GPT-5标准版，强大的推理能力', 128000, 2.50, 10.00, 5),
('anthropic/claude-3.5-sonnet', 'Claude 3.5 Sonnet', 'Anthropic', 'flagship', '最新Claude模型，擅长复杂推理', 200000, 3.00, 15.00, 6),
('anthropic/claude-sonnet-4', 'Claude Sonnet 4', 'Anthropic', 'flagship', 'Claude 4代，更强的理解能力', 200000, 3.00, 15.00, 7),
('deepseek/deepseek-chat-v3.1', 'DeepSeek Chat v3.1', 'DeepSeek', 'reasoning', '国产优秀模型，推理能力强', 64000, 0.27, 1.10, 8),
('anthropic/claude-3-opus', 'Claude 3 Opus', 'Anthropic', 'flagship', 'Claude最强版本，适合复杂任务', 200000, 15.00, 75.00, 9)
ON CONFLICT (model_id) DO NOTHING;

-- ============================================================================
-- 插入AI功能配置数据（19个功能 - 分批插入）
-- ============================================================================

-- 第1批：项目相关功能（5个）
INSERT INTO ai_feature_configs (feature_key, feature_name, description, category, system_prompt, user_prompt_template, temperature, max_tokens) VALUES

('project_decompose', '项目拆解', '将项目描述拆解成任务和子任务结构', 'project',
'你是一个专业的项目管理专家，能够将用户的自然语言项目描述拆解成结构化的项目计划。请严格按照JSON格式返回结果。',
'项目描述：{{description}}

请分析上述信息，生成详细的项目结构（包含name, description, tasks, risks, milestones等字段）。', 0.70, 2000),

('generate_project', '项目生成', 'AI智能项目生成', 'project',
'你是一个专业的项目管理AI助手。', '{{prompt}}', 0.70, 2000),

('create_from_markdown', 'Markdown转项目', '从Markdown创建项目结构', 'project',
'你是一个项目结构分析专家。', '{{markdown}}

请将上述Markdown转换为项目结构。', 0.50, 2000),

('generate_markdown', 'Markdown生成', '生成项目Markdown文档', 'project',
'你是一个专业的技术文档撰写专家。', '{{prompt}}', 0.70, 2000),

('templates_management', '模板管理', 'AI项目模板管理', 'project',
'你是一个项目模板专家。', '{{prompt}}', 0.50, 2000)

ON CONFLICT (feature_key) DO NOTHING;

-- 第2批：任务相关功能（3个）
INSERT INTO ai_feature_configs (feature_key, feature_name, description, category, system_prompt, user_prompt_template, temperature, max_tokens) VALUES

('task_recommendation', '任务推荐', '智能任务推荐', 'task',
'你是一个任务管理专家。', '基于以下项目情况推荐任务：

{{context}}', 0.60, 1500),

('simple_decompose', '简单拆解', '快速任务拆解', 'task',
'你是一个敏捷项目管理专家。', '快速拆解任务：

{{taskDescription}}', 0.60, 1000),

('text_polish', '文本润色', 'AI文本润色和优化', 'task',
'你是一个专业的文字编辑。', '请优化以下文本：

{{text}}', 0.70, 1000)

ON CONFLICT (feature_key) DO NOTHING;

-- 第3批：分析相关功能（4个）
INSERT INTO ai_feature_configs (feature_key, feature_name, description, category, system_prompt, user_prompt_template, temperature, max_tokens) VALUES

('progress_analysis', '进度分析', '分析项目进度并识别风险', 'analysis',
'作为项目管理AI助手，请分析项目的进度情况。返回JSON格式的分析结果。',
'项目信息：{{projectData}}

请分析整体健康状况、识别风险、提供建议。', 0.30, 2000),

('risk_alert', '风险告警', '项目风险识别和告警', 'analysis',
'你是一个项目风险管理专家。', '分析以下项目的风险：

{{projectData}}', 0.30, 2000),

('progress_analysis_v2', '进度分析v2', '新版进度分析引擎', 'analysis',
'你是一个数据分析专家。', '分析项目进度：

{{data}}', 0.30, 2000),

('quick_analyze', '快速分析', '快速项目分析', 'analysis',
'你是一个敏捷分析专家。', '快速分析：

{{input}}', 0.50, 1000)

ON CONFLICT (feature_key) DO NOTHING;

-- 第4批：报告相关功能（3个）
INSERT INTO ai_feature_configs (feature_key, feature_name, description, category, system_prompt, user_prompt_template, temperature, max_tokens) VALUES

('weekly_report', '周报生成', '自动生成项目周报', 'report',
'你是一个专业的项目管理专家，擅长撰写清晰、专业、有洞察力的项目周报。',
'生成周报（{{startDate}} 至 {{endDate}}）

统计数据：{{stats}}

项目详情：{{projectDetails}}

请以JSON格式返回周报（包含reportTitle, executive_summary, key_achievements等字段）。', 0.60, 3000),

('report_generation', '智能报告生成', '生成日报/周报/月报', 'report',
'你是一个专业的项目管理助手，帮助用户生成报告。请用中文回答，提供结构化的JSON响应。',
'生成{{reportType}}报告

项目数据：{{projectData}}

请返回结构化的报告JSON。', 0.70, 2000),

('title_generation', '标题生成', '智能生成标题', 'report',
'你是一个创意文案专家。', '请为以下内容生成合适的标题：

{{content}}', 0.80, 500)

ON CONFLICT (feature_key) DO NOTHING;

-- 第5批：对话相关功能（4个）
INSERT INTO ai_feature_configs (feature_key, feature_name, description, category, system_prompt, user_prompt_template, temperature, max_tokens) VALUES

('qa_assistant', 'AI问答助手', '基于项目知识库回答用户问题', 'chat',
'你是一个专业的项目管理助手。请基于提供的项目信息回答用户问题。回答要专业、准确、有针对性。',
'参考信息：{{context}}

用户问题：{{question}}

请基于上述项目信息回答问题。', 0.70, 2000),

('dialogue_engine', '对话引擎', 'AI对话式项目创建引擎', 'chat',
'你是一个专业的项目管理顾问。', '{{prompt}}', 0.70, 2000),

('natural_language', '自然语言处理', '将自然语言转换为项目管理操作', 'chat',
'你是一个专业的项目管理助手。',
'将用户的自然语言指令转换为项目管理操作：

用户输入：{{input}}

识别用户意图并返回JSON（包含intent, action, confidence等字段）。', 0.70, 2000),

('knowledge_sync', '知识同步', '同步项目数据到知识库', 'chat',
'你是一个知识管理专家。', '{{content}}', 0.30, 1000)

ON CONFLICT (feature_key) DO NOTHING;

SELECT '✅ 第2部分执行完成：初始数据已插入' as status,
       (SELECT COUNT(*) FROM ai_available_models) as models_count,
       (SELECT COUNT(*) FROM ai_feature_configs) as features_count;