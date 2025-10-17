import { AI_CONFIG, AIConfigKey } from './config';
import { logger } from '@/lib/utils/logger';

export interface OpenRouterMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface OpenRouterRequest {
  model: string;
  messages: OpenRouterMessage[];
  temperature?: number;
  max_tokens?: number;
  response_format?: { type: 'json_object' };
}

export interface OpenRouterResponse {
  id: string;
  model: string;
  choices: Array<{
    message: {
      role: string;
      content: string;
    };
    finish_reason: string;
  }>;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export class OpenRouterClient {
  private apiKey: string;
  private baseUrl = 'https://openrouter.ai/api/v1/chat/completions';

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.OPENROUTER_API_KEY || '';

    // 安全日志：自动脱敏API密钥
    logger.debug('OpenRouterClient 初始化', {
      apiKey: this.apiKey, // 会被自动脱敏
      source: apiKey ? 'constructor-param' : 'env-variable',
    });

    if (!this.apiKey) {
      throw new Error('OpenRouter API key is required');
    }
  }

  async chat(
    messages: OpenRouterMessage[],
    options: {
      temperature?: AIConfigKey;
      maxTokens?: number;
      responseFormat?: 'text' | 'json';
      model?: string; // 允许指定模型,默认使用 primary
    } = {}
  ): Promise<{
    content: string;
    usage: {
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
      estimatedCost: number;
    };
    modelUsed: string; // 返回实际使用的模型
  }> {
    const model = options.model || AI_CONFIG.model.primary;
    const temperature = options.temperature
      ? AI_CONFIG.temperature[options.temperature]
      : AI_CONFIG.temperature.default;
    const maxTokens = options.maxTokens || AI_CONFIG.maxTokens.default;

    const request: OpenRouterRequest = {
      model,
      messages,
      temperature,
      max_tokens: maxTokens,
    };

    if (options.responseFormat === 'json') {
      request.response_format = { type: 'json_object' };
    }

    const response = await fetch(this.baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
        'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
        'X-Title': 'AI Project Manager',
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      const error = await response.json();

      // 安全日志：只记录元数据，不记录完整request body
      logger.error('OpenRouter API调用失败', {
        status: response.status,
        statusText: response.statusText,
        errorMessage: (error as Error)?.message,
        // 只记录元数据，不泄露用户输入内容
        requestMeta: {
          model: request.model,
          messageCount: request.messages?.length,
          temperature: request.temperature,
          maxTokens: request.max_tokens,
        },
      });

      throw new Error(`OpenRouter API error: ${(error as Error)?.message || response.statusText}`);
    }

    const data: OpenRouterResponse = await response.json();
    const choice = data.choices[0];

    if (!choice || !choice.message) {
      throw new Error('Invalid response from OpenRouter API');
    }

    const estimatedCost = this.calculateCost(
      data.usage.prompt_tokens,
      data.usage.completion_tokens,
      model
    );

    return {
      content: choice.message.content,
      usage: {
        promptTokens: data.usage.prompt_tokens,
        completionTokens: data.usage.completion_tokens,
        totalTokens: data.usage.total_tokens,
        estimatedCost,
      },
      modelUsed: data.model || model, // 优先使用响应中的 model,否则使用请求的 model
    };
  }

  private calculateCost(promptTokens: number, completionTokens: number, model: string): number {
    const costs: Record<string, { input: number; output: number }> = {
      'openai/gpt-5-chat': { input: 0.000002, output: 0.000006 },
      'openai/gpt-5': { input: 0.000002, output: 0.000006 },
    };

    const modelCost = costs[model] || costs['openai/gpt-5-chat'];
    const inputCost = (promptTokens / 1000) * modelCost.input;
    const outputCost = (completionTokens / 1000) * modelCost.output;

    return inputCost + outputCost;
  }

  async analyzeWithRetry<T>(
    systemPrompt: string,
    userPrompt: string,
    options: {
      temperature?: AIConfigKey;
      maxTokens?: number;
      parseJson?: boolean;
      maxRetries?: number;
      model?: string; // 允许指定模型
    } = {}
  ): Promise<{ result: T; usage: any; modelUsed: string }> {
    const maxRetries = options.maxRetries || 2;
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const messages: OpenRouterMessage[] = [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ];

        const response = await this.chat(messages, {
          temperature: options.temperature,
          maxTokens: options.maxTokens,
          responseFormat: options.parseJson ? 'json' : 'text',
          model: options.model,
        });

        if (options.parseJson) {
          try {
            const result = this.extractAndParseJson<T>(response.content);
            return { result, usage: response.usage, modelUsed: response.modelUsed };
          } catch (parseError) {
            const preview = response.content.substring(0, 200);
            logger.error('OpenRouterClient JSON解析失败', {
              preview,
              fullLength: response.content.length,
              error: parseError,
            });
            throw new Error(
              `Failed to parse JSON response. Content preview: ${preview}... (total ${response.content.length} chars)`
            );
          }
        }

        return { result: response.content as T, usage: response.usage, modelUsed: response.modelUsed };
      } catch (error) {
        lastError = error as Error;
        if (attempt < maxRetries) {
          await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
          continue;
        }
      }
    }

    throw lastError || new Error('Failed to analyze with OpenRouter');
  }

  private extractAndParseJson<T>(content: string): T {
    let jsonString = content.trim();

    const jsonBlockMatch = jsonString.match(/```json\s*([\s\S]*?)\s*```/);
    if (jsonBlockMatch) {
      jsonString = jsonBlockMatch[1].trim();
    } else {
      const codeBlockMatch = jsonString.match(/```\s*([\s\S]*?)\s*```/);
      if (codeBlockMatch) {
        jsonString = codeBlockMatch[1].trim();
      }
    }

    return JSON.parse(jsonString) as T;
  }
}