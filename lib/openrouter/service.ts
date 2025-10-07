import {
  ProjectDecomposition,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  TaskDecomposition,
  RiskAnalysis,
  SmartReport
} from "./types";
import { logger } from '@/lib/utils/logger';

// ============ 错误类型定义 ============
export enum AIErrorCode {
  UNAVAILABLE = 'AI_UNAVAILABLE',           // 所有模型都失败
  TIMEOUT = 'AI_TIMEOUT',                   // 请求超时
  RATE_LIMIT = 'AI_RATE_LIMIT',             // 超过速率限制
  INVALID_RESPONSE = 'AI_INVALID_RESPONSE', // 响应格式无效
  PARSE_ERROR = 'AI_PARSE_ERROR',           // JSON解析失败
  CONFIG_ERROR = 'AI_CONFIG_ERROR',         // 配置错误（如API key未设置）
}

export class AIError extends Error {
  constructor(
    public code: AIErrorCode,
    message: string,
    public retryable: boolean = false,
    public originalError?: Error
  ) {
    super(message);
    this.name = 'AIError';
  }
}

// ============ 统一返回格式 ============
export interface AIResult<T> {
  success: boolean;
  data?: T;
  error?: {
    code: AIErrorCode;
    message: string;
    retryable: boolean;
  };
  metadata?: {
    modelUsed: string;
    attemptCount: number;
    executionTimeMs: number;
  };
}

class OpenRouterService {
  private apiKey: string;
  private baseUrl = "https://openrouter.ai/api/v1";

  // 三层模型配置（按优先级排序）
  private modelTiers = {
    // 旗舰任务：需要高质量输出（复杂任务、项目分解）
    flagship: [
      'openai/gpt-5',                    // 第一层：GPT-5主力模型
      'anthropic/claude-sonnet-4.5',     // 第二层：Claude Sonnet 4.5备用
    ],
    // 快速任务：简单分析和处理（报告生成、风险分析）
    fast: [
      'google/gemini-2.5-flash-preview-09-2025',  // 第一层：Gemini快速模型
      'moonshotai/kimi-k2-0905',                  // 第二层：Kimi经济模型
    ],
  };

  constructor() {
    this.apiKey = process.env.OPENROUTER_API_KEY || "";
    if (!this.apiKey) {
      logger.warn('OpenRouterService初始化', {
        message: 'API密钥未配置',
        apiKey: this.apiKey, // 会被自动脱敏
      });
    }
  }

  /**
   * 核心AI调用方法 - 支持三层降级策略
   * @param prompt 用户提示词
   * @param taskType 任务类型（flagship或fast）
   * @param attemptCount 当前尝试次数（用于日志和元数据）
   */
  private async callAI(
    prompt: string,
    taskType: 'flagship' | 'fast' = 'flagship',
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    attemptCount: number = 0
  ): Promise<any> {
    const startTime = Date.now();

    // 检查API密钥
    if (!this.apiKey) {
      throw new AIError(
        AIErrorCode.CONFIG_ERROR,
        'OpenRouter API密钥未配置，请设置OPENROUTER_API_KEY环境变量',
        false
      );
    }

    const models = this.modelTiers[taskType];
    const errors: Array<{ model: string; error: Error }> = [];

    // 尝试每个模型，直到成功
    for (let i = 0; i < models.length; i++) {
      const model = models[i];
      const isLastModel = i === models.length - 1;

      try {
        logger.debug('OpenRouterService尝试调用AI模型', {
          model,
          taskType,
          attemptIndex: i + 1,
          totalModels: models.length,
          // 不记录prompt内容，保护用户隐私
        });

        const response = await fetch(`${this.baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${this.apiKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
            "X-Title": "Project Manager AI",
          },
          body: JSON.stringify({
            model,
            messages: [
              {
                role: "system",
                content: "你是一个专业的项目管理助手，帮助用户分解项目、分析风险、生成报告。请用中文回答，提供结构化的JSON响应。"
              },
              {
                role: "user",
                content: prompt
              }
            ],
            temperature: 0.7,
            max_tokens: 2000,
          }),
          signal: AbortSignal.timeout(30000), // 30秒超时
        });

        // 处理HTTP错误
        if (!response.ok) {
          const errorText = await response.text();

          logger.error('OpenRouterService API调用失败', {
            model,
            status: response.status,
            statusText: response.statusText,
            errorPreview: errorText.substring(0, 200),
            attemptIndex: i + 1,
          });

          // 根据HTTP状态码判断是否继续尝试下一个模型
          if (response.status === 404 || response.status === 400) {
            // 模型不可用
            const error = new Error(`模型不可用: ${errorText}`);
            errors.push({ model, error });

            if (isLastModel) {
              throw new AIError(
                AIErrorCode.UNAVAILABLE,
                `所有${models.length}个模型都不可用`,
                true,
                error
              );
            }
            continue;
          } else if (response.status === 429) {
            // 速率限制
            const error = new Error(`速率限制: ${errorText}`);
            errors.push({ model, error });

            if (isLastModel) {
              throw new AIError(
                AIErrorCode.RATE_LIMIT,
                `所有${models.length}个模型都触发速率限制`,
                true,
                error
              );
            }
            continue;
          } else if (response.status === 401 || response.status === 403) {
            // 认证失败，不可恢复
            throw new AIError(
              AIErrorCode.CONFIG_ERROR,
              `API认证失败: ${errorText}`,
              false
            );
          }

          // 其他错误
          const error = new Error(`API错误 [${response.status}]: ${errorText}`);
          errors.push({ model, error });

          if (isLastModel) {
            throw new AIError(
              AIErrorCode.UNAVAILABLE,
              `所有${models.length}个模型都返回API错误`,
              true,
              error
            );
          }
          continue;
        } else {
          // 成功响应，解析数据
          const data = await response.json();
          const content = data.choices?.[0]?.message?.content;

          if (!content) {
            const error = new Error('AI响应内容为空');
            errors.push({ model, error });

            if (isLastModel) {
              throw new AIError(
                AIErrorCode.INVALID_RESPONSE,
                `所有${models.length}个模型都返回了空响应`,
                true,
                error
              );
            }
            continue;
          }

          // 尝试解析JSON响应
          try {
            const parsedResult = JSON.parse(content);

            const executionTime = Date.now() - startTime;
            logger.info('OpenRouterService AI调用成功', {
              model,
              attemptIndex: i + 1,
              executionTimeMs: executionTime,
              contentLength: content.length,
            });

            return parsedResult;
          } catch (parseError) {
            const error = new Error(`JSON解析失败: ${parseError instanceof Error ? parseError.message : String(parseError)}`);
            errors.push({ model, error });

            logger.warn('OpenRouterService JSON解析失败', {
              model,
              contentPreview: content.substring(0, 200),
              parseError: error.message,
            });

            if (isLastModel) {
              throw new AIError(
                AIErrorCode.PARSE_ERROR,
                `所有${models.length}个模型都返回了无法解析的JSON`,
                true,
                error
              );
            }
            continue;
          }
        }
      } catch (error: unknown) {
        // 如果已经是AIError，直接抛出
        if (error instanceof AIError) {
          throw error;
        }

        // 获取错误消息和类型
        const errorMessage = error && typeof error === 'object' && 'message' in error
          ? String((error as { message: unknown }).message)
          : '未知错误';
        const errorName = error && typeof error === 'object' && 'name' in error
          ? String((error as { name: unknown }).name)
          : 'Error';

        logger.error('OpenRouterService模型调用异常', {
          model,
          attemptIndex: i + 1,
          error: errorMessage,
          errorType: errorName,
        });

        // 处理超时错误
        if (errorName === 'TimeoutError' || errorName === 'AbortError') {
          const timeoutError = new Error(`请求超时 (30s)`);
          errors.push({ model, error: timeoutError });

          if (isLastModel) {
            throw new AIError(
              AIErrorCode.TIMEOUT,
              `所有${models.length}个模型都超时`,
              true,
              timeoutError
            );
          }
          continue;
        }

        // 其他异常
        errors.push({ model, error: error instanceof Error ? error : new Error(errorMessage) });

        if (isLastModel) {
          throw new AIError(
            AIErrorCode.UNAVAILABLE,
            `所有${models.length}个模型都失败`,
            true,
            error as Error
          );
        }
        continue;
      }
    }

    // 所有模型都失败了
    const errorSummary = errors.map(e => `${e.model}: ${e.error.message}`).join('; ');
    logger.error('OpenRouterService所有模型都失败', {
      taskType,
      totalAttempts: errors.length,
      errors: errorSummary,
      executionTimeMs: Date.now() - startTime,
    });

    throw new AIError(
      AIErrorCode.UNAVAILABLE,
      `AI服务暂时不可用，已尝试${errors.length}个模型。详情: ${errorSummary}`,
      true, // 可以稍后重试
      errors[0]?.error
    );
  }

  /**
   * 项目分解 - 将项目分解为任务和子任务
   * 使用flagship模型以保证高质量输出
   */
  async decomposeProject(input: {
    projectName: string;
    description: string;
    goals?: string;
    estimatedDuration?: string;
  }): Promise<ProjectDecomposition> {
    const prompt = `
请将以下项目分解为具体的任务和子任务结构。

项目名称：${input.projectName}
项目描述：${input.description}
项目目标：${input.goals || "未指定"}
预计工期：${input.estimatedDuration || "未指定"}

请返回以下格式的JSON对象：
{
  "summary": "项目分解摘要（100字以内）",
  "total_estimated_hours": 总预估工时（数字）,
  "suggested_team_size": 建议团队规模（数字）,
  "risk_factors": ["风险1", "风险2"],
  "tasks": [
    {
      "name": "任务名称",
      "description": "任务描述",
      "priority": "urgent/high/medium/low",
      "estimated_hours": 预估工时（数字）,
      "status": "planning/todo",
      "subtasks": [
        {
          "name": "子任务名称",
          "description": "子任务描述",
          "priority": "urgent/high/medium/low",
          "estimated_hours": 预估工时（数字）,
          "status": "todo"
        }
      ]
    }
  ]
}

请根据项目的复杂度合理分解，通常包含3-8个主要任务，每个任务可包含2-5个子任务。
`;

    try {
      const result = await this.callAI(prompt, 'flagship');

      // 验证返回的数据结构
      if (!result || typeof result !== 'object') {
        throw new AIError(
          AIErrorCode.INVALID_RESPONSE,
          '项目分解返回了无效的数据格式',
          true
        );
      }

      if (!result.tasks || !Array.isArray(result.tasks)) {
        throw new AIError(
          AIErrorCode.INVALID_RESPONSE,
          '项目分解缺少tasks数组',
          true
        );
      }

      logger.info('OpenRouterService项目分解成功', {
        projectName: input.projectName,
        taskCount: result.tasks?.length || 0,
        totalHours: result.total_estimated_hours || 0,
      });

      return result as ProjectDecomposition;
    } catch (error) {
      // 如果是AIError，直接抛出
      if (error instanceof AIError) {
        throw error;
      }

      // 其他错误包装为AIError
      logger.error('OpenRouterService项目分解失败', {
        projectName: input.projectName,
        error: error instanceof Error ? error.message : String(error),
      });

      throw new AIError(
        AIErrorCode.UNAVAILABLE,
        `项目分解失败: ${error instanceof Error ? error.message : '未知错误'}`,
        true,
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * 风险分析 - 分析项目的潜在风险
   * 使用fast模型以提高响应速度
   */
  async analyzeRisks(projectData: unknown): Promise<RiskAnalysis> {
    const prompt = `
分析以下项目的潜在风险和改进建议：

项目数据：${JSON.stringify(projectData, null, 2)}

请返回以下格式的JSON对象：
{
  "risk_level": "low/medium/high",
  "delay_probability": 延期概率（0-100）,
  "critical_paths": ["关键路径1", "关键路径2"],
  "risk_factors": [
    {
      "factor": "风险因素",
      "impact": "low/medium/high",
      "probability": "low/medium/high",
      "mitigation": "缓解措施"
    }
  ],
  "recommendations": [
    {
      "priority": "urgent/high/medium/low",
      "action": "建议的行动",
      "expected_impact": "预期效果"
    }
  ],
  "estimated_completion_date": "预计完成日期",
  "confidence_level": 置信度（0-100）
}
`;

    try {
      const result = await this.callAI(prompt, 'fast');

      // 验证返回的数据结构
      if (!result || typeof result !== 'object') {
        throw new AIError(
          AIErrorCode.INVALID_RESPONSE,
          '风险分析返回了无效的数据格式',
          true
        );
      }

      logger.info('OpenRouterService风险分析成功', {
        riskLevel: result.risk_level,
        delayProbability: result.delay_probability,
        riskFactorCount: result.risk_factors?.length || 0,
      });

      return result as RiskAnalysis;
    } catch (error) {
      // 如果是AIError，直接抛出
      if (error instanceof AIError) {
        throw error;
      }

      // 其他错误包装为AIError
      logger.error('OpenRouterService风险分析失败', {
        error: error instanceof Error ? error.message : String(error),
      });

      throw new AIError(
        AIErrorCode.UNAVAILABLE,
        `风险分析失败: ${error instanceof Error ? error.message : '未知错误'}`,
        true,
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * 生成报告 - 生成日报/周报/月报
   * 使用fast模型以提高响应速度
   */
  async generateReport(
    type: "daily" | "weekly" | "monthly",
    data: any
  ): Promise<SmartReport> {
    const prompt = `
生成${type === "daily" ? "日报" : type === "weekly" ? "周报" : "月报"}

项目数据：${JSON.stringify(data, null, 2)}

请返回以下格式的JSON对象：
{
  "title": "报告标题",
  "period": "报告周期（如：2025年1月第3周）",
  "summary": "整体摘要（200字以内）",
  "highlights": ["亮点1", "亮点2", "亮点3"],
  "achievements": [
    {
      "task": "完成的任务",
      "impact": "产生的影响",
      "completion_date": "完成日期"
    }
  ],
  "in_progress": [
    {
      "task": "进行中的任务",
      "progress": 进度百分比,
      "expected_completion": "预计完成日期"
    }
  ],
  "blockers": [
    {
      "issue": "阻塞问题",
      "impact": "影响范围",
      "proposed_solution": "建议解决方案"
    }
  ],
  "next_steps": ["下一步计划1", "下一步计划2"],
  "metrics": {
    "tasks_completed": 完成任务数,
    "tasks_in_progress": 进行中任务数,
    "overall_progress": 整体进度百分比,
    "efficiency_score": 效率评分（0-100）
  }
}
`;

    try {
      const result = await this.callAI(prompt, 'fast');

      // 验证返回的数据结构
      if (!result || typeof result !== 'object') {
        throw new AIError(
          AIErrorCode.INVALID_RESPONSE,
          '报告生成返回了无效的数据格式',
          true
        );
      }

      logger.info('OpenRouterService报告生成成功', {
        reportType: type,
        title: result.title,
        achievementCount: result.achievements?.length || 0,
      });

      return result as SmartReport;
    } catch (error) {
      // 如果是AIError，直接抛出
      if (error instanceof AIError) {
        throw error;
      }

      // 其他错误包装为AIError
      logger.error('OpenRouterService报告生成失败', {
        reportType: type,
        error: error instanceof Error ? error.message : String(error),
      });

      throw new AIError(
        AIErrorCode.UNAVAILABLE,
        `报告生成失败: ${error instanceof Error ? error.message : '未知错误'}`,
        true,
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * 自然语言处理 - 将用户输入转换为结构化操作
   * 使用fast模型以提高响应速度
   */
  async processNaturalLanguage(input: string): Promise<any> {
    const prompt = `
将用户的自然语言指令转换为项目管理操作：

用户输入：${input}

识别用户意图并返回以下格式的JSON对象：
{
  "intent": "create_task/update_task/query_status/generate_report/other",
  "action": {
    "type": "具体操作类型",
    "params": {
      // 操作参数
    }
  },
  "confidence": 置信度（0-100）,
  "clarification_needed": 是否需要澄清（true/false）,
  "clarification_question": "如果需要澄清，提出的问题"
}

示例：
- "创建一个登录功能的任务" -> intent: "create_task"
- "把用户注册任务的优先级改为紧急" -> intent: "update_task"
- "显示本周完成的任务" -> intent: "query_status"
`;

    try {
      const result = await this.callAI(prompt, 'fast');

      // 验证返回的数据结构
      if (!result || typeof result !== 'object') {
        throw new AIError(
          AIErrorCode.INVALID_RESPONSE,
          '自然语言处理返回了无效的数据格式',
          true
        );
      }

      logger.info('OpenRouterService自然语言处理成功', {
        inputLength: input.length,
        intent: result.intent,
        confidence: result.confidence,
      });

      return result;
    } catch (error) {
      // 如果是AIError，直接抛出
      if (error instanceof AIError) {
        throw error;
      }

      // 其他错误包装为AIError
      logger.error('OpenRouterService自然语言处理失败', {
        inputPreview: input.substring(0, 100),
        error: error instanceof Error ? error.message : String(error),
      });

      throw new AIError(
        AIErrorCode.UNAVAILABLE,
        `自然语言处理失败: ${error instanceof Error ? error.message : '未知错误'}`,
        true,
        error instanceof Error ? error : undefined
      );
    }
  }
}

export const openRouterService = new OpenRouterService();