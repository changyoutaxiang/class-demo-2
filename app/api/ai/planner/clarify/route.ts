import { createClient } from '@/lib/supabase/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { NextRequest, NextResponse } from 'next/server';
import { buildClarifyPrompt } from '@/lib/ai/prompts/planner-clarify';
import { OpenRouterClient } from '@/lib/ai/openrouter-client';
import { safeParse, ClarifyResponseSchema } from '@/lib/validations/ai-planner';
import { checkRateLimit, getClientIP } from '@/lib/utils/rate-limiter';
import {
  API_CONFIG,
  INPUT_VALIDATION,
  ERROR_MESSAGES,
} from '@/lib/config/ai-planner-config';

// 创建 OpenRouter 客户端实例
const openRouterClient = new OpenRouterClient(
  process.env.OPENROUTER_API_KEY
);

/**
 * POST /api/ai/planner/clarify
 *
 * 根据用户输入生成澄清问题
 *
 * Request Body:
 * {
 *   userInput: string;          // 用户的初始项目描述
 *   conversationHistory?: {     // 可选：之前的对话历史
 *     role: 'user' | 'assistant';
 *     content: string;
 *   }[];
 * }
 *
 * Response:
 * {
 *   questions: ClarifyingQuestion[];  // 生成的澄清问题列表
 *   roundNumber: number;              // 当前轮次
 * }
 */
export async function POST(req: NextRequest) {
  const startTime = Date.now();

  try {
    const supabase = await createClient();

    // 1. 验证用户身份
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: ERROR_MESSAGES.api.unauthorized },
        { status: 401 }
      );
    }

    // 2. 限流检查
    const clientIP = getClientIP(req);
    const rateLimitResult = checkRateLimit(
      clientIP,
      '/api/ai/planner/clarify',
      API_CONFIG.rateLimit.clarify
    );

    if (!rateLimitResult.allowed) {
      return NextResponse.json(
        {
          error: ERROR_MESSAGES.api.rateLimitExceeded,
          retryAfter: rateLimitResult.retryAfter,
        },
        {
          status: 429,
          headers: {
            'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
            'X-RateLimit-Reset': new Date(rateLimitResult.resetTime).toISOString(),
            'Retry-After': rateLimitResult.retryAfter?.toString() || '60',
          },
        }
      );
    }

    // 3. 解析请求体
    const body = await req.json();
    const { userInput, conversationHistory = [], currentRound = 0 } = body;

    // 4. 输入验证
    if (!userInput || typeof userInput !== 'string') {
      return NextResponse.json(
        { error: ERROR_MESSAGES.validation.empty },
        { status: 400 }
      );
    }

    const trimmedInput = userInput.trim();
    const minLength = INPUT_VALIDATION.userInput.minLength;
    const maxLength = INPUT_VALIDATION.userInput.maxLength;

    if (trimmedInput.length < minLength) {
      return NextResponse.json(
        { error: ERROR_MESSAGES.validation.tooShort(minLength) },
        { status: 400 }
      );
    }

    if (trimmedInput.length > maxLength) {
      return NextResponse.json(
        { error: ERROR_MESSAGES.validation.tooLong(maxLength) },
        { status: 400 }
      );
    }

    // 5. 生成澄清问题的 prompt
    const prompt = buildClarifyPrompt(
      trimmedInput,
      conversationHistory,
      currentRound
    );

    // 6. 调用 AI 生成澄清问题
    const aiStartTime = Date.now();
    const response = await openRouterClient.chat(
      [{ role: 'user', content: prompt }],
      {
        temperature: API_CONFIG.tokens.clarify.temperature,
        maxTokens: API_CONFIG.tokens.clarify.maxTokens,
        responseFormat: 'json',
      }
    );
    const aiDuration = Date.now() - aiStartTime;

    // 7. 解析 AI 响应
    const aiResponse = response.content;

    // 8. 提取 JSON 内容
    const jsonMatch = aiResponse.match(/```json\s*([\s\S]*?)\s*```/);
    const jsonContent = jsonMatch ? jsonMatch[1] : aiResponse;

    let parsedData: unknown;
    try {
      parsedData = JSON.parse(jsonContent);
    } catch (parseError) {
      console.error('[Clarify API] JSON解析失败:', parseError);
      console.error('[Clarify API] AI响应内容:', aiResponse.substring(0, 500));
      return NextResponse.json(
        { error: ERROR_MESSAGES.api.parseError },
        { status: 500 }
      );
    }

    // 9. 使用 Zod 验证响应结构
    const validationResult = safeParse(ClarifyResponseSchema, parsedData);

    if (!validationResult.success) {
      console.error('[Clarify API] Zod验证失败:', validationResult.error);
      console.error('[Clarify API] 解析的数据:', parsedData);
      return NextResponse.json(
        { error: ERROR_MESSAGES.validation.invalidFormat },
        { status: 500 }
      );
    }

    const {
      questions,
      currentRound: aiRoundNumber,
      totalRounds,
      canSkip,
      canGenerate,
      qualitySummary,
    } = validationResult.data;

    // 10. 性能日志
    const totalDuration = Date.now() - startTime;
    console.log('[Clarify API] 性能指标:', {
      totalDuration: `${totalDuration}ms`,
      aiDuration: `${aiDuration}ms`,
      tokensUsed: response.usage.totalTokens,
      roundNumber: aiRoundNumber,
    });

    // 11. 返回生成的澄清问题
    return NextResponse.json(
      {
        questions,
        roundNumber: aiRoundNumber,
        totalRounds,
        canSkip,
        canGenerate,
        qualitySummary,
      },
      {
        headers: {
          'X-Response-Time': `${totalDuration}ms`,
          'X-AI-Time': `${aiDuration}ms`,
          'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
        },
      }
    );
  } catch (error) {
    const duration = Date.now() - startTime;
    console.error('[Clarify API] 请求失败:', {
      error: error instanceof Error ? error.message : String(error),
      duration: `${duration}ms`,
    });

    // 区分不同类型的错误
    if (error instanceof Error) {
      if (error.message.includes('API key')) {
        return NextResponse.json(
          { error: 'AI服务配置错误，请联系管理员' },
          { status: 500 }
        );
      }
      if (error.message.includes('rate limit')) {
        return NextResponse.json(
          { error: ERROR_MESSAGES.api.rateLimitExceeded },
          { status: 429 }
        );
      }
      if (error.message.includes('timeout') || error.message.includes('ETIMEDOUT')) {
        return NextResponse.json(
          { error: ERROR_MESSAGES.api.timeout },
          { status: 504 }
        );
      }
      if (error.message.includes('network') || error.message.includes('ECONNREFUSED')) {
        return NextResponse.json(
          { error: ERROR_MESSAGES.api.networkError },
          { status: 503 }
        );
      }
    }

    return NextResponse.json(
      { error: ERROR_MESSAGES.generic.unknown },
      { status: 500 }
    );
  }
}
