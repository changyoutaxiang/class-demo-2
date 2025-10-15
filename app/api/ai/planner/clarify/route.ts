import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';
import { buildClarifyPrompt } from '@/lib/ai/prompts/planner-clarify';
import { OpenRouterClient } from '@/lib/ai/openrouter-client';
import { safeParse, ClarifyResponseSchema } from '@/lib/validations/ai-planner';

// 创建 OpenRouter 客户端实例
const openRouterClient = new OpenRouterClient(
  process.env.OPENROUTER_API_KEY || '',
  process.env.OPENROUTER_MODEL_PRIMARY || 'deepseek/deepseek-chat-v3.1'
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
  try {
    const supabase = await createClient();

    // 1. 验证用户身份
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: '未授权访问' }, { status: 401 });
    }

    // 2. 解析请求体
    const body = await req.json();
    const { userInput, conversationHistory = [] } = body;

    // 验证必填字段
    if (!userInput || typeof userInput !== 'string' || userInput.trim().length < 10) {
      return NextResponse.json(
        { error: '项目描述至少需要10个字符' },
        { status: 400 }
      );
    }

    // 3. 生成澄清问题的 prompt
    const prompt = buildClarifyPrompt(
      userInput.trim(),
      conversationHistory
    );

    // 4. 调用 AI 生成澄清问题
    const response = await openRouterClient.chat({
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.7, // 平衡创造性和准确性
      maxTokens: 1500,
    });

    // 5. 解析 AI 响应
    let aiResponse: string;
    if (typeof response === 'string') {
      aiResponse = response;
    } else if (response && typeof response === 'object' && 'content' in response) {
      aiResponse = (response as { content: string }).content;
    } else {
      throw new Error('AI响应格式错误');
    }

    // 6. 提取 JSON 内容
    const jsonMatch = aiResponse.match(/```json\s*([\s\S]*?)\s*```/);
    const jsonContent = jsonMatch ? jsonMatch[1] : aiResponse;

    let parsedData: unknown;
    try {
      parsedData = JSON.parse(jsonContent);
    } catch (parseError) {
      console.error('JSON解析失败:', parseError);
      console.error('AI响应内容:', aiResponse);
      return NextResponse.json(
        { error: 'AI响应格式无效，请重试' },
        { status: 500 }
      );
    }

    // 7. 使用 Zod 验证响应结构
    const validationResult = safeParse(ClarifyResponseSchema, parsedData);

    if (!validationResult.success) {
      console.error('Zod验证失败:', validationResult.error);
      console.error('解析的数据:', parsedData);
      return NextResponse.json(
        { error: `数据验证失败: ${validationResult.error}` },
        { status: 500 }
      );
    }

    const {
      questions,
      currentRound,
      totalRounds,
      canSkip,
      canGenerate,
      qualitySummary,
    } = validationResult.data;

    // 8. 返回生成的澄清问题
    return NextResponse.json({
      questions,
      roundNumber: currentRound,
      totalRounds,
      canSkip,
      canGenerate,
      qualitySummary,
    });
  } catch (error) {
    console.error('生成澄清问题失败:', error);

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
          { error: 'AI服务繁忙，请稍后重试' },
          { status: 429 }
        );
      }
    }

    return NextResponse.json(
      { error: '生成澄清问题失败，请重试' },
      { status: 500 }
    );
  }
}
