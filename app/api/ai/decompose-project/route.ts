import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  ProjectDecomposeRequest,
  ProjectDecomposeResponse,
  ProjectTemplate,
  ProjectStructure,
  TaskStructure,
  SubtaskStructure
} from '@/types/professional';

// OpenRouter API配置
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';

export async function POST(request: NextRequest) {
  try {
    const startTime = Date.now();
    const supabase = await createClient();
    const { description, projectGroupId, constraints }: ProjectDecomposeRequest = await request.json();

    if (!description || description.trim().length < 10) {
      return NextResponse.json(
        { error: '项目描述太短，请提供更详细的描述（至少10个字符）' },
        { status: 400 }
      );
    }

    // 1. 分析项目描述，匹配合适的模板
    const template = await findBestTemplate(supabase, description);

    // 2. 调用AI进行项目拆解
    const aiResult = await decomposeProjectWithAI(description, template, constraints);

    // 3. 后处理和验证
    const processedResult = await postProcessResult(aiResult, template);

    // 4. 保存拆解历史
    await saveDecompositionHistory(supabase, {
      original_description: description,
      generated_structure: processedResult,
      template_used_id: template?.id,
      processing_time: Date.now() - startTime,
      ai_model_used: 'google/gemini-2.5-flash'
    });

    const response: ProjectDecomposeResponse = {
      project: processedResult,
      confidence: calculateConfidence(processedResult, template),
      template_used: template || undefined,
      processing_time: Date.now() - startTime,
      warnings: generateWarnings(processedResult)
    };

    return NextResponse.json(response);

  } catch (error) {
    console.error('项目拆解失败:', error);
    return NextResponse.json(
      { error: '项目拆解服务暂时不可用，请稍后重试' },
      { status: 500 }
    );
  }
}

/**
 * 查找最匹配的项目模板
 */
async function findBestTemplate(supabase: any, description: string): Promise<ProjectTemplate | null> {
  try {
    // 提取关键词
    const keywords = extractKeywords(description);

    // 查询匹配的模板
    const { data: templates, error } = await supabase
      .from('project_templates')
      .select('*')
      .order('usage_count', { ascending: false });

    if (error || !templates || templates.length === 0) {
      return null;
    }

    // 计算匹配度
    let bestMatch = null;
    let bestScore = 0;

    for (const template of templates) {
      const score = calculateTemplateMatchScore(keywords, template.keywords);
      if (score > bestScore) {
        bestScore = score;
        bestMatch = template;
      }
    }

    // 如果匹配度太低，返回null
    return bestScore > 0.3 ? bestMatch : null;

  } catch (error) {
    console.error('模板匹配失败:', error);
    return null;
  }
}

/**
 * 提取关键词
 */
function extractKeywords(description: string): string[] {
  // 简单的关键词提取，可以用更复杂的NLP算法优化
  const keywords = description
    .toLowerCase()
    .replace(/[^\u4e00-\u9fa5a-zA-Z0-9\s]/g, '') // 保留中文、英文、数字和空格
    .split(/\s+/)
    .filter(word => word.length > 1)
    .slice(0, 20); // 限制关键词数量

  return keywords;
}

/**
 * 计算模板匹配度
 */
function calculateTemplateMatchScore(inputKeywords: string[], templateKeywords: string[]): number {
  if (!templateKeywords || templateKeywords.length === 0) return 0;

  let matches = 0;
  for (const keyword of inputKeywords) {
    if (templateKeywords.some(tk => tk.includes(keyword) || keyword.includes(tk))) {
      matches++;
    }
  }

  return matches / Math.max(inputKeywords.length, templateKeywords.length);
}

/**
 * 使用AI进行项目拆解
 */
async function decomposeProjectWithAI(
  description: string,
  template: ProjectTemplate | null,
  constraints?: any
): Promise<ProjectStructure> {

  const systemPrompt = `你是一个专业的项目管理专家，能够将用户的自然语言项目描述拆解成结构化的项目计划。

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
5. 必须返回有效的JSON格式`;

  const userPrompt = `项目描述：${description}

${template ? `参考模板：${template.name}
模板结构：${JSON.stringify(template.typical_structure, null, 2)}
常见风险：${template.common_risks.join('、')}
最佳实践：${template.best_practices.join('、')}
平均工期：${template.avg_duration_days}天` : ''}

${constraints ? `约束条件：
${constraints.maxDuration ? `最大工期：${constraints.maxDuration}天` : ''}
${constraints.teamSize ? `团队规模：${constraints.teamSize}人` : ''}
${constraints.budget ? `预算限制：${constraints.budget}` : ''}` : ''}

请分析上述信息，生成详细的项目结构。`;

  try {
    const response = await fetch(OPENROUTER_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
        'X-Title': '项目管理系统'
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.7,
        max_tokens: 2000
      })
    });

    if (!response.ok) {
      throw new Error(`AI API调用失败: ${response.status}`);
    }

    const data = await response.json();
    const aiContent = data.choices[0]?.message?.content;

    if (!aiContent) {
      throw new Error('AI返回内容为空');
    }

    // 解析AI返回的JSON
    try {
      const result = JSON.parse(aiContent);
      return result as ProjectStructure;
    } catch (parseError) {
      // 如果JSON解析失败，尝试提取JSON部分
      const jsonMatch = aiContent.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]) as ProjectStructure;
      }
      throw new Error('AI返回的不是有效的JSON格式');
    }

  } catch (error) {
    console.error('AI项目拆解失败:', error);

    // 返回基于模板的默认结构
    return generateFallbackStructure(description, template);
  }
}

/**
 * 生成fallback结构
 */
function generateFallbackStructure(description: string, template: ProjectTemplate | null): ProjectStructure {
  const projectName = extractProjectName(description) || '新项目';

  // 基于模板生成基础结构
  if (template && template.typical_structure?.phases) {
    const tasks: TaskStructure[] = template.typical_structure.phases.map(phase => ({
      name: phase.name,
      description: `${phase.name}阶段的相关工作`,
      estimated_hours: Math.round((template.avg_duration_days || 30) * 8 * phase.duration_ratio),
      priority: 'medium' as const,
      subtasks: phase.tasks.map(taskName => ({
        name: taskName,
        description: `${taskName}的具体实现`,
        estimated_hours: Math.round((template.avg_duration_days || 30) * 8 * phase.duration_ratio / phase.tasks.length),
        priority: 'medium' as const
      }))
    }));

    return {
      name: projectName,
      description: description.substring(0, 200),
      estimated_duration: template.avg_duration_days || 30,
      priority: 'medium',
      category: template.category,
      tasks,
      risks: template.common_risks,
      milestones: template.typical_structure.phases.map(p => `${p.name}完成`),
      team_size: 2
    };
  }

  // 通用默认结构
  return {
    name: projectName,
    description: description.substring(0, 200),
    estimated_duration: 14,
    priority: 'medium',
    category: 'general',
    tasks: [
      {
        name: '需求分析',
        description: '分析和整理项目需求',
        estimated_hours: 16,
        priority: 'high',
        subtasks: [
          { name: '需求收集', description: '收集用户需求', estimated_hours: 8, priority: 'high' },
          { name: '需求整理', description: '整理和分析需求', estimated_hours: 8, priority: 'medium' }
        ]
      },
      {
        name: '方案设计',
        description: '设计实现方案',
        estimated_hours: 24,
        priority: 'high',
        subtasks: [
          { name: '架构设计', description: '设计系统架构', estimated_hours: 12, priority: 'high' },
          { name: '详细设计', description: '详细功能设计', estimated_hours: 12, priority: 'medium' }
        ]
      },
      {
        name: '开发实现',
        description: '具体开发工作',
        estimated_hours: 48,
        priority: 'medium',
        subtasks: [
          { name: '核心功能开发', description: '开发核心功能', estimated_hours: 32, priority: 'high' },
          { name: '辅助功能开发', description: '开发辅助功能', estimated_hours: 16, priority: 'low' }
        ]
      },
      {
        name: '测试验收',
        description: '测试和验收工作',
        estimated_hours: 16,
        priority: 'medium',
        subtasks: [
          { name: '功能测试', description: '测试各项功能', estimated_hours: 8, priority: 'high' },
          { name: '用户验收', description: '用户验收测试', estimated_hours: 8, priority: 'medium' }
        ]
      }
    ],
    risks: ['需求变更', '技术难点', '时间延期'],
    milestones: ['需求确认', '设计完成', '开发完成', '项目交付'],
    team_size: 2
  };
}

/**
 * 提取项目名称
 */
function extractProjectName(description: string): string | null {
  // 简单的项目名称提取逻辑
  const patterns = [
    /开发(.{2,20}?)系统/,
    /建设(.{2,20}?)平台/,
    /制作(.{2,20}?)产品/,
    /设计(.{2,20}?)方案/,
    /(.{2,20}?)项目/
  ];

  for (const pattern of patterns) {
    const match = description.match(pattern);
    if (match && match[1]) {
      return match[1].trim();
    }
  }

  return null;
}

/**
 * 后处理结果
 */
async function postProcessResult(result: ProjectStructure, template: ProjectTemplate | null): Promise<ProjectStructure> {
  // 验证和修正数据
  if (!result.name || result.name.length < 2) {
    result.name = '新项目';
  }

  if (!result.description || result.description.length < 10) {
    result.description = '项目描述待补充';
  }

  if (!result.estimated_duration || result.estimated_duration < 1) {
    result.estimated_duration = template?.avg_duration_days || 14;
  }

  if (!result.priority) {
    result.priority = 'medium';
  }

  if (!result.tasks || result.tasks.length === 0) {
    result.tasks = [
      {
        name: '项目启动',
        description: '项目启动相关工作',
        estimated_hours: 8,
        priority: 'high',
        subtasks: []
      }
    ];
  }

  // 确保任务数据完整性
  result.tasks = result.tasks.map(task => ({
    ...task,
    estimated_hours: task.estimated_hours || 8,
    priority: task.priority || 'medium',
    subtasks: (task.subtasks || []).map(subtask => ({
      ...subtask,
      estimated_hours: subtask.estimated_hours || 2,
      priority: subtask.priority || 'medium'
    }))
  }));

  if (!result.risks) result.risks = [];
  if (!result.milestones) result.milestones = [];
  if (!result.team_size) result.team_size = 1;

  return result;
}

/**
 * 计算置信度
 */
function calculateConfidence(result: ProjectStructure, template: ProjectTemplate | null): number {
  let confidence = 0.5; // 基础置信度

  // 基于模板匹配的置信度调整
  if (template) {
    confidence += 0.2;
  }

  // 基于结构完整性的置信度调整
  if (result.tasks && result.tasks.length >= 3) confidence += 0.1;
  if (result.tasks && result.tasks.some(t => t.subtasks && t.subtasks.length > 0)) confidence += 0.1;
  if (result.risks && result.risks.length > 0) confidence += 0.05;
  if (result.milestones && result.milestones.length > 0) confidence += 0.05;

  return Math.min(confidence, 0.95);
}

/**
 * 生成警告信息
 */
function generateWarnings(result: ProjectStructure): string[] {
  const warnings: string[] = [];

  if (result.estimated_duration > 90) {
    warnings.push('项目工期较长，建议拆分为多个阶段');
  }

  if (result.tasks.length > 10) {
    warnings.push('任务数量较多，建议合并相关任务');
  }

  const totalHours = result.tasks.reduce((sum, task) => sum + task.estimated_hours, 0);
  if (totalHours > result.estimated_duration * 8 * (result.team_size || 1) * 1.2) {
    warnings.push('工时估算可能过于乐观，建议适当增加缓冲时间');
  }

  if (!result.risks || result.risks.length === 0) {
    warnings.push('未识别到项目风险，建议手动添加风险管理');
  }

  return warnings;
}

/**
 * 保存拆解历史
 */
async function saveDecompositionHistory(supabase: any, historyData: any) {
  try {
    await supabase
      .from('project_decomposition_history')
      .insert([historyData]);
  } catch (error) {
    console.error('保存拆解历史失败:', error);
    // 不影响主流程，仅记录错误
  }
}