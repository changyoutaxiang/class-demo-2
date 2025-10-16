import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { callAIFeature } from '@/lib/ai/ai-config-helper';
import {
  ChatRequestSchema,
  ChatApiResponseSchema,
  safeParse,
} from '@/lib/validations/ai-features';

/**
 * AI 聊天 API
 * 使用配置系统统一管理提示词和模型选择
 */
export async function POST(req: NextRequest) {
  try {
    // 0. 用户认证（安全检查）
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // 1. 解析请求体
    const body = await req.json();

    // 2. 验证请求数据
    const validationResult = safeParse(ChatRequestSchema, body);
    if (!validationResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: `请求数据验证失败: ${validationResult.error}`,
        },
        { status: 400 }
      );
    }

    const { message, conversationHistory, context } = validationResult.data;

    // 3. 准备模板变量
    const variables: Record<string, unknown> = {
      message,
      conversationHistory: conversationHistory
        ? conversationHistory
            .map((msg) => `${msg.role}: ${msg.content}`)
            .join('\n')
        : null,
    };

    // 添加额外的上下文信息（如果有）
    if (context) {
      Object.assign(variables, context);
    }

    // 4. 调用 AI 功能（使用配置系统）
    const result = await callAIFeature<string>({
      featureKey: 'chat',
      variables,
    });

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: result.error,
        },
        { status: 500 }
      );
    }

    // 5. 返回响应
    const response = ChatApiResponseSchema.parse({
      success: true,
      data: {
        reply: result.data,
        timestamp: new Date().toISOString(),
        metadata: {
          modelUsed: result.metadata.modelUsed,
          tokensUsed: result.metadata.tokensUsed,
        },
      },
    });

    return NextResponse.json(response);
  } catch (error) {
    console.error('Chat API error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : '处理请求时出现错误',
      },
      { status: 500 }
    );
  }
}