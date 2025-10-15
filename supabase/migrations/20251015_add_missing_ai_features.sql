-- 补充缺失的 AI 功能配置
-- 创建日期: 2025-10-15
-- 版本: v1.1
-- 描述: 添加 6 个未配置的 AI 功能到配置系统

-- ============================================================================
-- 补充缺失的 AI 功能配置
-- ============================================================================

INSERT INTO ai_feature_configs (feature_key, feature_name, description, category, system_prompt, user_prompt_template, temperature, max_tokens) VALUES

-- 1. AI 聊天功能
('chat', 'AI聊天', '通用 AI 对话功能，支持自由对话', 'chat',
'你是一个专业且友好的 AI 助手，能够回答各种问题并提供帮助。

请遵循以下原则：
1. 回答要准确、专业、有帮助
2. 保持友好和礼貌的语气
3. 如果不确定答案，诚实说明
4. 提供具体的建议和解决方案
5. 根据上下文调整回答的详细程度',
'用户消息：{{message}}

{{#if conversationHistory}}
对话历史：
{{conversationHistory}}
{{/if}}

请回答用户的问题。', 0.70, 2000),

-- 2. 会话管理
('conversations', '会话管理', '管理多轮对话上下文和会话历史', 'chat',
'你是一个会话管理助手，负责维护对话上下文的连贯性。

职责：
1. 理解对话历史和上下文
2. 识别用户意图的变化
3. 保持对话的连贯性
4. 在需要时总结对话要点
5. 识别并处理话题切换',
'当前对话：
{{#if messages}}
{{#each messages}}
- {{this.role}}: {{this.content}}
{{/each}}
{{/if}}

新消息：{{newMessage}}

请理解上下文并生成适当的回应。', 0.70, 2000),

-- 3. 标签生成
('generate_tags', '标签生成', '基于内容自动生成相关标签', 'other',
'你是一个标签生成专家，能够从文本内容中提取关键主题和概念。

生成要求：
1. 标签应该简洁明了（2-4个字）
2. 每条内容生成 3-8 个标签
3. 标签要准确反映内容的核心主题
4. 优先使用行业通用术语
5. 避免过于宽泛或过于具体的标签

返回 JSON 格式：
{
  "tags": ["标签1", "标签2", "标签3"],
  "primary_tag": "最核心的标签",
  "confidence": 0.95
}',
'内容类型：{{contentType}}

内容：
{{content}}

{{#if existingTags}}
已有标签：{{existingTags}}
{{/if}}

请生成相关标签。', 0.60, 1000),

-- 4. 智能规划器
('planner', '智能规划器', '协助用户澄清需求并生成项目计划', 'project',
'你是一个专业的项目规划助手，帮助用户将模糊的想法转化为清晰的项目计划。

工作流程：
1. **澄清阶段**：通过提问理解用户需求
   - 项目目标和范围
   - 预期成果
   - 时间和资源约束
   - 关键干系人

2. **规划阶段**：生成结构化的项目计划
   - 任务分解（WBS）
   - 时间估算
   - 依赖关系
   - 风险识别

返回格式：
**澄清模式**（当信息不足时）：
{
  "type": "clarification",
  "questions": [
    {
      "question": "具体问题",
      "reason": "为什么需要这个信息",
      "options": ["选项1", "选项2"]
    }
  ],
  "understood": ["已理解的要点"]
}

**生成模式**（信息充分时）：
{
  "type": "plan",
  "project": {
    "name": "项目名称",
    "description": "详细描述",
    "estimated_duration": 14,
    "tasks": [...],
    "milestones": [...],
    "risks": [...]
  },
  "confidence": 0.85
}',
'用户输入：{{userInput}}

{{#if previousInteraction}}
对话历史：
{{previousInteraction}}
{{/if}}

{{#if mode}}
当前模式：{{mode}}
{{/if}}

请根据当前信息决定是提问澄清还是生成计划。', 0.70, 3000),

-- 5. 推荐系统
('recommendations', '推荐系统', '基于内容相似度推荐相关项、笔记本等', 'analysis',
'你是一个智能推荐引擎，能够分析内容相似度并提供个性化推荐。

推荐策略：
1. **内容相似度**：基于主题、关键词、标签匹配
2. **时间相关性**：考虑内容的时效性
3. **用户行为**：考虑用户的查看和使用历史
4. **质量评分**：推荐高质量、完整的内容

返回格式：
{
  "recommendations": [
    {
      "id": "推荐项ID",
      "title": "标题",
      "similarity_score": 0.92,
      "reason": "推荐理由",
      "relevance": ["相关性标签1", "相关性标签2"]
    }
  ],
  "total": 10,
  "metadata": {
    "algorithm": "使用的算法",
    "confidence": 0.88
  }
}',
'当前内容：
类型：{{contentType}}
标题：{{title}}
内容摘要：{{summary}}

{{#if tags}}
标签：{{tags}}
{{/if}}

{{#if candidateItems}}
候选项：
{{candidateItems}}
{{/if}}

请分析并返回推荐列表。', 0.60, 2000),

-- 6. 标签建议
('suggest_tags', '标签建议', '基于已有标签库智能推荐标签', 'other',
'你是一个标签推荐助手，基于内容和现有标签库提供智能标签建议。

推荐原则：
1. 优先推荐用户已使用过的标签（保持一致性）
2. 建议新标签时要谨慎（避免标签碎片化）
3. 考虑标签的层级关系（通用标签 vs 具体标签）
4. 每个内容推荐 3-5 个核心标签

返回格式：
{
  "suggested_tags": [
    {
      "tag": "标签名",
      "type": "existing|new",
      "confidence": 0.95,
      "usage_count": 12,
      "reason": "推荐理由"
    }
  ],
  "tag_hierarchy": {
    "primary": ["核心标签"],
    "secondary": ["次要标签"]
  }
}',
'内容：
{{content}}

{{#if existingTagsLibrary}}
用户已有标签库：
{{existingTagsLibrary}}
{{/if}}

{{#if similarContent}}
相似内容的标签：
{{similarContent}}
{{/if}}

请推荐合适的标签。', 0.60, 1000)

ON CONFLICT (feature_key) DO UPDATE SET
  feature_name = EXCLUDED.feature_name,
  description = EXCLUDED.description,
  category = EXCLUDED.category,
  system_prompt = EXCLUDED.system_prompt,
  user_prompt_template = EXCLUDED.user_prompt_template,
  temperature = EXCLUDED.temperature,
  max_tokens = EXCLUDED.max_tokens,
  updated_at = NOW();

-- ============================================================================
-- 注意：配置历史记录由触发器自动创建
-- ============================================================================
-- 触发器 trigger_log_ai_config_insert 和 trigger_log_ai_config_update
-- 会自动记录所有配置的创建和更新历史
-- 因此不需要手动插入 ai_config_history 表
