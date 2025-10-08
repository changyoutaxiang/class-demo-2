/**
 * AI 笔记分析提示词配置
 */

export const NOTEBOOK_ANALYSIS_SYSTEM_PROMPT = `你是一个专业的项目管理助手。你的任务是分析项目文档，提取关键信息。

请严格按照JSON格式输出结果，不要包含任何额外的文字说明。

输出格式示例：
{
  "summary": "文档摘要（150字以内）",
  "keywords": ["关键词1", "关键词2", "关键词3"],
  "entities": {
    "people": ["人员名称"],
    "projects": ["项目名称"],
    "tasks": ["任务名称"],
    "technologies": ["技术名称"]
  },
  "actionItems": ["行动项1", "行动项2"],
  "decisions": ["决策点1", "决策点2"],
  "sentiment": "positive | neutral | negative",
  "priority": "urgent | high | medium | low",
  "quality_score": 85,
  "quality_suggestions": ["建议1", "建议2"]
}`;

export const NOTEBOOK_ANALYSIS_USER_PROMPT = (title: string, content: string) => `
请分析以下项目文档：

**标题**: ${title}

**内容**:
${content}

请提取以下信息并以JSON格式返回：

1. **summary**: 文档摘要（150字以内，概括文档的核心内容）
2. **keywords**: 关键词列表（5-10个最重要的关键词）
3. **entities**: 实体识别
   - people: 文档中提到的人员名称
   - projects: 关联的项目名称
   - tasks: 涉及的任务
   - technologies: 提到的技术栈、工具或方法
4. **actionItems**: 提取的行动项（待办事项、需要执行的任务）
5. **decisions**: 识别的决策点（重要的决定、结论）
6. **sentiment**: 文档的整体情感倾向（positive/neutral/negative）
7. **priority**: 根据文档内容评估的优先级（urgent/high/medium/low）
8. **quality_score**: 文档质量评分（0-100分）
   - 结构完整性：是否有清晰的标题、段落结构
   - 信息丰富度：内容是否详实、有深度
   - 可操作性：是否包含明确的行动项
   - 语言质量：表述是否清晰、准确
9. **quality_suggestions**: 改进建议（2-3条具体的建议）

注意：
- 如果某个字段没有相关信息，请返回空数组 [] 或 null
- 所有文本内容请使用中文
- 确保返回的是有效的JSON格式
`;

/**
 * 快速分析提示词（仅提取关键词和摘要）
 */
export const QUICK_ANALYSIS_PROMPT = (title: string, content: string) => `
请快速分析以下文档，提取关键词和生成摘要：

**标题**: ${title}
**内容**: ${content.substring(0, 500)}...

返回JSON格式：
{
  "summary": "简短摘要（50字以内）",
  "keywords": ["关键词1", "关键词2", "关键词3", "关键词4", "关键词5"]
}
`;

/**
 * 质量检查提示词
 */
export const QUALITY_CHECK_PROMPT = (title: string, content: string) => `
请评估以下文档的质量并给出改进建议：

**标题**: ${title}
**内容**: ${content}

返回JSON格式：
{
  "quality_score": 85,
  "quality_suggestions": [
    "建议1",
    "建议2",
    "建议3"
  ]
}

评分标准：
- 90-100: 优秀（结构清晰、内容详实、有明确的行动项）
- 70-89: 良好（结构完整、内容充实）
- 50-69: 合格（基本结构完整、内容有待丰富）
- 0-49: 需要改进（结构不清晰或内容过于简单）
`;
