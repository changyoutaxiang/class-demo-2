-- AI配置管理系统数据库迁移
-- 创建日期: 2025-09-27
-- 版本: v1.0
-- 描述: 统一管理所有AI功能的模型选择和提示词配置

-- ============================================================================
-- 表1: ai_available_models - 可用AI模型库
-- ============================================================================
CREATE TABLE IF NOT EXISTS ai_available_models (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id TEXT UNIQUE NOT NULL,
  model_name TEXT NOT NULL,
  provider TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('flagship', 'fast', 'reasoning', 'specialized')),
  description TEXT,
  context_window INTEGER,
  input_cost_per_1m DECIMAL(10, 6),
  output_cost_per_1m DECIMAL(10, 6),
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE ai_available_models IS 'AI模型库 - 存储所有可用的AI模型信息';
COMMENT ON COLUMN ai_available_models.model_id IS '模型唯一标识符（如: google/gemini-2.5-flash）';
COMMENT ON COLUMN ai_available_models.category IS '模型分类: flagship旗舰/fast快速/reasoning推理/specialized专用';
COMMENT ON COLUMN ai_available_models.input_cost_per_1m IS '输入成本（美元/百万tokens）';
COMMENT ON COLUMN ai_available_models.output_cost_per_1m IS '输出成本（美元/百万tokens）';

-- ============================================================================
-- 表2: ai_feature_configs - AI功能配置表
-- ============================================================================
CREATE TABLE IF NOT EXISTS ai_feature_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feature_key TEXT UNIQUE NOT NULL,
  feature_name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL CHECK (category IN ('project', 'task', 'analysis', 'report', 'chat', 'other')),
  selected_model_id UUID REFERENCES ai_available_models(id) ON DELETE SET NULL,
  fallback_model_id UUID REFERENCES ai_available_models(id) ON DELETE SET NULL,
  system_prompt TEXT NOT NULL,
  user_prompt_template TEXT NOT NULL,
  temperature DECIMAL(3, 2) DEFAULT 0.70 CHECK (temperature >= 0 AND temperature <= 1),
  max_tokens INTEGER DEFAULT 2000 CHECK (max_tokens > 0),
  timeout_ms INTEGER DEFAULT 30000,
  is_enabled BOOLEAN DEFAULT true,
  allow_user_override BOOLEAN DEFAULT false,
  version INTEGER DEFAULT 1,
  usage_count INTEGER DEFAULT 0,
  last_used_at TIMESTAMPTZ,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE ai_feature_configs IS 'AI功能配置 - 每个AI功能的模型和提示词配置';
COMMENT ON COLUMN ai_feature_configs.feature_key IS '功能唯一标识（如: project_decompose）';
COMMENT ON COLUMN ai_feature_configs.category IS '功能分类: project项目/task任务/analysis分析/report报告/chat对话';
COMMENT ON COLUMN ai_feature_configs.system_prompt IS '系统提示词 - 定义AI角色和行为';
COMMENT ON COLUMN ai_feature_configs.user_prompt_template IS '用户提示词模板 - 支持变量占位符';
COMMENT ON COLUMN ai_feature_configs.allow_user_override IS '是否允许用户在调用时覆盖参数';

-- ============================================================================
-- 表3: ai_config_history - 配置变更历史
-- ============================================================================
CREATE TABLE IF NOT EXISTS ai_config_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feature_config_id UUID REFERENCES ai_feature_configs(id) ON DELETE CASCADE,
  feature_key TEXT NOT NULL,
  change_type TEXT NOT NULL CHECK (change_type IN ('create', 'update', 'delete', 'rollback')),
  old_config JSONB,
  new_config JSONB NOT NULL,
  changed_by TEXT,
  change_reason TEXT,
  version_before INTEGER,
  version_after INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE ai_config_history IS 'AI配置历史 - 记录所有配置变更用于审计和回滚';
COMMENT ON COLUMN ai_config_history.old_config IS '变更前的完整配置快照（JSONB格式）';
COMMENT ON COLUMN ai_config_history.new_config IS '变更后的完整配置快照（JSONB格式）';

-- ============================================================================
-- 索引优化
-- ============================================================================

-- ai_available_models索引
CREATE INDEX idx_ai_models_provider ON ai_available_models(provider) WHERE is_active = true;
CREATE INDEX idx_ai_models_category ON ai_available_models(category) WHERE is_active = true;

-- ai_feature_configs索引
CREATE INDEX idx_ai_configs_category ON ai_feature_configs(category);
CREATE INDEX idx_ai_configs_enabled ON ai_feature_configs(is_enabled) WHERE is_enabled = true;
CREATE INDEX idx_ai_configs_model ON ai_feature_configs(selected_model_id);
CREATE INDEX idx_ai_configs_updated ON ai_feature_configs(updated_at DESC);

-- ai_config_history索引
CREATE INDEX idx_ai_history_feature ON ai_config_history(feature_config_id, created_at DESC);
CREATE INDEX idx_ai_history_key ON ai_config_history(feature_key, created_at DESC);
CREATE INDEX idx_ai_history_user ON ai_config_history(changed_by, created_at DESC);

-- ============================================================================
-- 触发器：自动更新updated_at时间戳
-- ============================================================================

CREATE OR REPLACE FUNCTION update_ai_config_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_ai_models_updated
  BEFORE UPDATE ON ai_available_models
  FOR EACH ROW
  EXECUTE FUNCTION update_ai_config_timestamp();

CREATE TRIGGER trigger_ai_configs_updated
  BEFORE UPDATE ON ai_feature_configs
  FOR EACH ROW
  EXECUTE FUNCTION update_ai_config_timestamp();

-- ============================================================================
-- 触发器：自动记录配置变更历史
-- ============================================================================

CREATE OR REPLACE FUNCTION log_ai_config_change()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    INSERT INTO ai_config_history (
      feature_config_id,
      feature_key,
      change_type,
      old_config,
      new_config,
      changed_by,
      version_before,
      version_after
    ) VALUES (
      NEW.id,
      NEW.feature_key,
      'update',
      to_jsonb(OLD),
      to_jsonb(NEW),
      NEW.updated_by,
      OLD.version,
      NEW.version
    );
    NEW.version = OLD.version + 1;
  ELSIF TG_OP = 'INSERT' THEN
    INSERT INTO ai_config_history (
      feature_config_id,
      feature_key,
      change_type,
      old_config,
      new_config,
      changed_by,
      version_before,
      version_after
    ) VALUES (
      NEW.id,
      NEW.feature_key,
      'create',
      NULL,
      to_jsonb(NEW),
      NEW.created_by,
      0,
      1
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_log_ai_config_change
  BEFORE INSERT OR UPDATE ON ai_feature_configs
  FOR EACH ROW
  EXECUTE FUNCTION log_ai_config_change();

-- ============================================================================
-- RLS (Row Level Security) 策略
-- ============================================================================

ALTER TABLE ai_available_models ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_feature_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_config_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "允许所有用户读取可用模型"
  ON ai_available_models FOR SELECT
  USING (true);

CREATE POLICY "允许所有用户读取功能配置"
  ON ai_feature_configs FOR SELECT
  USING (true);

CREATE POLICY "允许认证用户更新功能配置"
  ON ai_feature_configs FOR UPDATE
  USING (auth.role() = 'authenticated');

CREATE POLICY "允许所有用户读取配置历史"
  ON ai_config_history FOR SELECT
  USING (true);

-- ============================================================================
-- 预置数据：AI模型库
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
('anthropic/claude-3-opus', 'Claude 3 Opus', 'Anthropic', 'flagship', 'Claude最强版本，适合复杂任务', 200000, 15.00, 75.00, 9);

-- ============================================================================
-- 预置数据：AI功能配置（19个功能）
-- ============================================================================

INSERT INTO ai_feature_configs (feature_key, feature_name, description, category, system_prompt, user_prompt_template, temperature, max_tokens) VALUES

('project_decompose', '项目拆解', '将项目描述拆解成任务和子任务结构', 'project',
'你是一个专业的项目管理专家，能够将用户的自然语言项目描述拆解成结构化的项目计划。

请严格按照以下JSON格式返回结果，不要包含任何其他文本：

{
  "name": "项目名称",
  "description": "项目描述",
  "estimated_duration": 14,
  "priority": "high",
  "category": "软件开发",
  "tasks": [
    {
      "name": "任务名称",
      "description": "任务描述",
      "estimated_hours": 24,
      "priority": "high",
      "subtasks": [
        {
          "name": "子任务名称",
          "description": "子任务描述",
          "estimated_hours": 8,
          "priority": "medium"
        }
      ]
    }
  ],
  "risks": ["风险1", "风险2"],
  "milestones": ["里程碑1", "里程碑2"],
  "team_size": 2
}

关键要求：
1. 工期估算要合理（estimated_duration为天数，estimated_hours为小时数）
2. 优先级要准确（urgent/high/medium/low）
3. 任务拆解要详细但不过度（3-8个主要任务，每个任务2-5个子任务）
4. 考虑项目类型的常见模式
5. 必须返回有效的JSON格式',
'项目描述：{{description}}

{{#if template}}
参考模板：{{template.name}}
模板结构：{{template.typical_structure}}
常见风险：{{template.common_risks}}
最佳实践：{{template.best_practices}}
平均工期：{{template.avg_duration_days}}天
{{/if}}

{{#if constraints}}
约束条件：
{{#if constraints.maxDuration}}最大工期：{{constraints.maxDuration}}天{{/if}}
{{#if constraints.teamSize}}团队规模：{{constraints.teamSize}}人{{/if}}
{{#if constraints.budget}}预算限制：{{constraints.budget}}{{/if}}
{{/if}}

请分析上述信息，生成详细的项目结构。', 0.70, 2000),

('qa_assistant', 'AI问答助手', '基于项目知识库回答用户问题', 'chat',
'你是一个专业的项目管理助手。请基于提供的项目信息回答用户问题。

回答要求：
1. 优先使用提供的项目信息进行回答
2. 如果信息不足，给出合理的项目管理建议
3. 回答要专业、准确、有针对性
4. 如果涉及具体数据，要明确标明来源
5. 保持简洁明了，突出重点

{{#if context}}
参考以下项目信息：

{{context}}
{{/if}}',
'用户问题：{{question}}

请基于上述项目信息回答问题。如果相关信息不足，请给出专业的项目管理建议。', 0.70, 2000),

('progress_analysis', '进度分析', '分析项目进度并识别风险', 'analysis',
'作为项目管理AI助手，请分析以下项目的进度情况：

**项目信息:**
- 名称: {{projectName}}
- 状态: {{project.status}}
- 优先级: {{project.priority}}
- 开始日期: {{project.start_date}}
- 预计结束日期: {{project.estimated_end_date}}
- 进度: {{progressPercentage}}%

**任务统计:**
- 总任务数: {{totalTasks}}
- 已完成: {{completedTasks}}
- 阻塞中: {{blockedTasks}}
- 逾期: {{overdueTasks}}

**任务详情:**
{{tasks}}

请返回JSON格式的分析结果：
{
  "overallHealth": "excellent|good|warning|critical",
  "estimatedCompletion": "预计完成时间描述",
  "insights": [
    {
      "type": "success|warning|error|info",
      "title": "洞察标题",
      "description": "详细描述"
    }
  ],
  "recommendations": ["具体建议1", "具体建议2"],
  "risks": [
    {
      "level": "high|medium|low",
      "description": "风险描述",
      "impact": "影响说明"
    }
  ]
}

分析要点:
1. 评估整体健康状况 (excellent: >80%完成且无阻塞, good: 60-80%, warning: 40-60%, critical: <40%或有严重阻塞)
2. 识别关键风险和阻塞点
3. 提供3-5条具体可执行的建议
4. 预测项目完成时间
5. 分析任务优先级分布是否合理',
'', 0.30, 2000),

('weekly_report', '周报生成', '自动生成项目周报', 'report',
'你是一个专业的项目管理专家，擅长撰写清晰、专业、有洞察力的项目周报。',
'作为一名专业的项目经理，请根据以下项目数据生成一份详细的周报。

报告时间范围：{{startDate}} 至 {{endDate}}

项目总数：{{totalProjects}}
活跃项目：{{activeProjects}}

本周统计数据：
- 新创建任务：{{tasksCreated}}
- 完成任务：{{tasksCompleted}}
- 进行中任务：{{tasksInProgress}}
- 阻塞任务：{{tasksBlocked}}
- 总工时：{{totalHours}}小时

项目详情：
{{projectDetails}}

请生成一份专业的周报，包含以下内容：
1. 执行摘要：概括本周的整体进展
2. 关键成就：本周完成的重要任务和里程碑
3. 面临的挑战：遇到的问题和阻碍
4. 下周重点：下周需要关注的任务
5. 建议和改进：对项目管理的建议

请以JSON格式返回周报（包含reportTitle, reportPeriod, executive_summary, sections, key_achievements, challenges, next_week_priorities, recommendations, overall_status等字段）。

只返回JSON，不要其他说明文字。', 0.60, 3000),

('natural_language', '自然语言处理', '将自然语言转换为项目管理操作', 'chat',
'你是一个专业的项目管理助手。',
'将用户的自然语言指令转换为项目管理操作：

用户输入：{{input}}

识别用户意图并返回以下格式的JSON对象：
{
  "intent": "create_task/update_task/query_status/generate_report/other",
  "action": {
    "type": "具体操作类型",
    "params": {}
  },
  "confidence": 0-100,
  "clarification_needed": true/false,
  "clarification_question": "如果需要澄清，提出的问题"
}

示例：
- "创建一个登录功能的任务" -> intent: "create_task"
- "把用户注册任务的优先级改为紧急" -> intent: "update_task"
- "显示本周完成的任务" -> intent: "query_status"', 0.70, 2000),

('report_generation', '智能报告生成', '生成日报/周报/月报', 'report',
'你是一个专业的项目管理助手，帮助用户分解项目、分析风险、生成报告。请用中文回答，提供结构化的JSON响应。',
'生成{{reportType}}报告

项目数据：{{projectData}}

请返回结构化的报告JSON。', 0.70, 2000),

('generate_project', '项目生成', 'AI智能项目生成', 'project',
'你是一个专业的项目管理AI助手。', '{{prompt}}', 0.70, 2000),

('generate_markdown', 'Markdown生成', '生成项目Markdown文档', 'other',
'你是一个专业的技术文档撰写专家。', '{{prompt}}', 0.70, 2000),

('dialogue_engine', '对话引擎', 'AI对话式项目创建引擎', 'chat',
'你是一个专业的项目管理顾问。', '{{prompt}}', 0.70, 2000),

('create_from_markdown', 'Markdown转项目', '从Markdown创建项目结构', 'project',
'你是一个项目结构分析专家。', '{{markdown}}\n\n请将上述Markdown转换为项目结构。', 0.50, 2000),

('knowledge_sync', '知识同步', '同步项目数据到知识库', 'other',
'你是一个知识管理专家。', '{{content}}', 0.30, 1000),

('templates_management', '模板管理', 'AI项目模板管理', 'other',
'你是一个项目模板专家。', '{{prompt}}', 0.50, 2000),

('text_polish', '文本润色', 'AI文本润色和优化', 'other',
'你是一个专业的文字编辑。', '请优化以下文本：\n\n{{text}}', 0.70, 1000),

('title_generation', '标题生成', '智能生成标题', 'other',
'你是一个创意文案专家。', '请为以下内容生成合适的标题：\n\n{{content}}', 0.80, 500),

('risk_alert', '风险告警', '项目风险识别和告警', 'analysis',
'你是一个项目风险管理专家。', '分析以下项目的风险：\n\n{{projectData}}', 0.30, 2000),

('task_recommendation', '任务推荐', '智能任务推荐', 'task',
'你是一个任务管理专家。', '基于以下项目情况推荐任务：\n\n{{context}}', 0.60, 1500),

('simple_decompose', '简单拆解', '快速任务拆解', 'task',
'你是一个敏捷项目管理专家。', '快速拆解任务：\n\n{{taskDescription}}', 0.60, 1000),

('progress_analysis_v2', '进度分析v2', '新版进度分析引擎', 'analysis',
'你是一个数据分析专家。', '分析项目进度：\n\n{{data}}', 0.30, 2000),

('quick_analyze', '快速分析', '快速项目分析', 'analysis',
'你是一个敏捷分析专家。', '快速分析：\n\n{{input}}', 0.50, 1000);

-- ============================================================================
-- 为所有功能配置设置默认模型（使用Gemini 2.5 Flash）
-- ============================================================================

UPDATE ai_feature_configs
SET selected_model_id = (SELECT id FROM ai_available_models WHERE model_id = 'google/gemini-2.5-flash-preview-09-2025' LIMIT 1),
    fallback_model_id = (SELECT id FROM ai_available_models WHERE model_id = 'openai/gpt-5-mini' LIMIT 1);

-- ============================================================================
-- 完成
-- ============================================================================

COMMENT ON SCHEMA public IS 'AI配置管理系统迁移完成 - v1.0 - 2025-09-27';