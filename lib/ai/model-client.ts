/**
 * AI模型客户端 - 支持多模型和降级策略
 */

import { logger } from '@/lib/utils/logger';

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";

// 模型优先级配置
const MODEL_PRIORITY = {
  // 通用旗舰模型（用于复杂任务）
  flagship: [
    'deepseek/deepseek-chat-v3.1',  // DeepSeek Chat v3.1
    'anthropic/claude-3.5-sonnet',  // Claude Sonnet 备用
  ],
  // 快速经济模型（用于简单任务）
  fast: [
    'deepseek/deepseek-chat-v3.1',  // DeepSeek Chat v3.1
    'google/gemini-2.0-flash-exp:free',  // Gemini 2.0 Flash 免费版
  ],
  // 推理模型（用于分析任务）
  reasoning: [
    'deepseek/deepseek-chat-v3.1',  // DeepSeek Chat v3.1
    'anthropic/claude-3.5-sonnet',  // Claude Sonnet 备用
  ]
};

export type ModelType = keyof typeof MODEL_PRIORITY;

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface TokenUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

interface ChatOptions {
  temperature?: number;
  max_tokens?: number;
  modelType?: ModelType;
}

interface AIResponse {
  content: string;
  model: string;
  usage?: TokenUsage;
}

/**
 * 调用AI模型，支持自动降级
 */
export async function callAIModel(
  messages: ChatMessage[],
  options: ChatOptions = {}
): Promise<AIResponse> {
  const {
    temperature = 0.3,
    max_tokens = 2000,
    modelType = 'flagship'
  } = options;

  if (!OPENROUTER_API_KEY) {
    throw new Error('OpenRouter API key not configured');
  }

  const models = MODEL_PRIORITY[modelType];
  let lastError: Error | null = null;

  // 尝试每个模型，直到成功
  for (const model of models) {
    try {
      logger.debug('尝试使用AI模型', { model, modelType });

      const response = await fetch(OPENROUTER_API_URL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
          'X-Title': 'Project Manager - AI Feature'
        },
        body: JSON.stringify({
          model,
          messages,
          temperature,
          max_tokens
        })
      });

      if (!response.ok) {
        const errorText = await response.text();

        // 安全日志：只记录元数据，不记录用户输入内容
        logger.error('AI模型调用失败', {
          model,
          status: response.status,
          error: errorText,
          requestMeta: {
            messageCount: messages.length,
            temperature,
            maxTokens: max_tokens,
          },
        });

        // 如果是模型不可用，尝试下一个
        if (response.status === 404 || response.status === 400) {
          lastError = new Error(`Model ${model} not available: ${errorText}`);
          continue;
        }

        throw new Error(`OpenRouter API error: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      const content = result.choices?.[0]?.message?.content;
      const usage = result.usage;

      if (!content) {
        throw new Error('No content received from AI');
      }

      logger.info('AI模型调用成功', {
        model,
        contentLength: content.length,
        usage: usage ? {
          prompt_tokens: usage.prompt_tokens,
          completion_tokens: usage.completion_tokens,
          total_tokens: usage.total_tokens
        } : 'no usage data'
      });

      return {
        content,
        model,
        usage: usage ? {
          prompt_tokens: usage.prompt_tokens,
          completion_tokens: usage.completion_tokens,
          total_tokens: usage.total_tokens
        } : undefined
      };

    } catch (error) {
      logger.error('AI模型异常', { model, error });
      lastError = error as Error;

      // 如果是最后一个模型，抛出错误
      if (model === models[models.length - 1]) {
        throw lastError;
      }

      // 否则继续尝试下一个模型
      continue;
    }
  }

  // 如果所有模型都失败了
  throw lastError || new Error('All AI models failed');
}

/**
 * 向后兼容的函数 - 只返回内容字符串
 */
export async function callAIModelString(
  messages: ChatMessage[],
  options: ChatOptions = {}
): Promise<string> {
  const response = await callAIModel(messages, options);
  return response.content;
}

/**
 * 解析AI返回的JSON内容
 */
export function parseAIResponse(content: string): any {
  try {
    // 1. 首先尝试处理markdown代码块格式 ```json ... ```
    const markdownPatterns = [
      /```json\s*([\s\S]*?)```/i,
      /```JSON\s*([\s\S]*?)```/i,
      /```\s*([\s\S]*?)```/  // 没有语言标识的代码块
    ];

    for (const pattern of markdownPatterns) {
      const match = content.match(pattern);
      if (match && match[1]) {
        try {
          // 提取并清理JSON内容
          let jsonContent = match[1].trim();
          // 修复可能的JSON问题
          jsonContent = jsonContent
            .replace(/,\s*([}\]])/g, '$1')  // 移除尾随逗号
            .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');  // 移除控制字符

          // 处理可能被截断的JSON
          if (jsonContent.includes('...') && !jsonContent.includes('"..."')) {
            // 尝试补全被截断的JSON
            const lastOpenBrace = jsonContent.lastIndexOf('{');
            const lastOpenBracket = jsonContent.lastIndexOf('[');
            if (lastOpenBrace > lastOpenBracket) {
              // 对象被截断，尝试闭合
              const openBraces = (jsonContent.match(/\{/g) || []).length;
              const closeBraces = (jsonContent.match(/\}/g) || []).length;
              const missingBraces = openBraces - closeBraces;
              jsonContent = jsonContent.replace(/\.\.\.*$/, '') + '}'.repeat(Math.max(0, missingBraces));
            }
          }

          return JSON.parse(jsonContent);
        } catch (e) {
          logger.warn('Markdown JSON解析失败', { error: e });
        }
      }
    }

    // 2. 处理Gemini等模型的思考过程输出
    if (content.includes('<thinking>')) {
      content = content.replace(/<thinking>[\s\S]*?<\/thinking>/g, '').trim();
    }

    // 3. 移除可能的前导文字（中文或英文说明）
    // 匹配并移除JSON前的说明文字
    const jsonStartPatterns = [
      /^[\s\S]*?(\{[\s\S]*\})\s*$/,  // 查找最后一个完整的JSON对象
      /^[\s\S]*?(\[[\s\S]*\])\s*$/   // 查找最后一个完整的JSON数组
    ];

    for (const pattern of jsonStartPatterns) {
      const match = content.match(pattern);
      if (match && match[1]) {
        try {
          let jsonStr = match[1];
          // 清理和修复JSON
          jsonStr = jsonStr
            .replace(/,\s*([}\]])/g, '$1')  // 移除尾随逗号
            .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');  // 移除控制字符

          return JSON.parse(jsonStr);
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        } catch (e) {
          // 继续尝试其他方法
        }
      }
    }

    // 4. 尝试找到JSON块（更宽松的匹配）
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        let jsonStr = jsonMatch[0];
        // 移除控制字符但保留必要的换行
        jsonStr = jsonStr.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
        // 修复可能的尾随逗号问题
        jsonStr = jsonStr.replace(/,\s*([}\]])/g, '$1');

        return JSON.parse(jsonStr);
      } catch (e) {
        logger.warn('提取的JSON解析失败', { error: e });

        // 尝试更激进的清理
        try {
          const cleaned = jsonMatch[0]
            .replace(/[\n\r\t]+/g, ' ')  // 替换所有换行和制表符为空格
            .replace(/,\s*([}\]])/g, '$1')  // 移除尾随逗号
            .replace(/([{,])\s*(\w+):/g, '$1"$2":')  // 给未加引号的键添加引号
            .replace(/'/g, '"')  // 替换单引号为双引号
            .trim();
          return JSON.parse(cleaned);
        } catch (e2) {
          logger.warn('清理后的JSON解析失败', { error: e2 });
        }
      }
    }

    // 5. 尝试从文本中提取JSON数组
    const arrayMatch = content.match(/\[[\s\S]*?\]/);
    if (arrayMatch) {
      try {
        let jsonStr = arrayMatch[0];
        jsonStr = jsonStr.replace(/,\s*([}\]])/g, '$1');
        return JSON.parse(jsonStr);
      } catch (e) {
        logger.warn('JSON数组解析失败', { error: e });
      }
    }

    // 6. 最后尝试直接解析整个内容
    const trimmedContent = content.trim();
    if (trimmedContent.startsWith('{') || trimmedContent.startsWith('[')) {
      try {
        return JSON.parse(trimmedContent);
      } catch (e) {
        logger.warn('清理内容JSON解析失败', { error: e });
      }
    }

    // 如果所有方法都失败了，记录详细错误信息
    logger.error('AI响应JSON解析完全失败', {
      contentPreview: content.substring(0, 500),
      contentLength: content.length,
    });

    return null;
  } catch (error) {
    logger.error('parseAIResponse异常', {
      error,
      contentType: typeof content,
    });
    return null;
  }
}

/**
 * 生成任务分解的prompt
 */
export function generateProjectDecomposePrompt(
  projectName: string,
  description: string,
  goals?: string,
  estimatedDuration?: string
): string {
  return `作为一名专业的项目管理分析师，请分析以下项目并生成详细的任务分解结构：

项目名称：${projectName}
项目描述：${description}
${goals ? `项目目标：${goals}` : ''}
${estimatedDuration ? `预计工期：${estimatedDuration}` : ''}

请生成一个包含任务和子任务的项目分解结构。每个任务应包含：
- 任务名称（简洁明确）
- 任务描述（详细说明）
- 预估工时（小时）
- 优先级（urgent/high/medium/low）
- 子任务列表

请以JSON格式返回，格式如下：
{
  "tasks": [
    {
      "name": "任务名称",
      "description": "任务描述",
      "estimated_hours": 16,
      "priority": "high",
      "subtasks": [
        {
          "name": "子任务名称",
          "description": "子任务描述",
          "estimated_hours": 4,
          "priority": "medium"
        }
      ]
    }
  ],
  "summary": "项目分解总结",
  "total_estimated_hours": 120,
  "suggested_team_size": 2,
  "risk_factors": ["风险1", "风险2"],
  "milestones": [
    {
      "name": "里程碑名称",
      "description": "里程碑描述",
      "target_date": "建议完成日期"
    }
  ]
}`;
}

/**
 * 根据任务复杂度选择合适的模型类型
 */
export function selectModelType(taskComplexity: 'simple' | 'moderate' | 'complex'): ModelType {
  switch (taskComplexity) {
    case 'simple':
      return 'fast';
    case 'moderate':
      return 'reasoning';
    case 'complex':
      return 'flagship';
    default:
      return 'flagship';
  }
}