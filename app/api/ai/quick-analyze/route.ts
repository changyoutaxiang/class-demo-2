import { NextRequest, NextResponse } from 'next/server';
import { withValidation, createSuccessResponse, createErrorResponse } from '@/lib/validations/middleware';
import { quickAnalyzeSchema } from '@/lib/validations/api';
import { createRouteHandlerClient } from '@/lib/supabase/server';
import { QuickAnalyzeRequest } from '@/types/quick-create';
import { QuickAnalyzer } from '@/lib/ai/quick-create/analyzer';

export const POST = withValidation<QuickAnalyzeRequest>(
  async (request: NextRequest, { body }: { body: QuickAnalyzeRequest }) => {
    const startTime = Date.now();
    const requestId = crypto.randomUUID();

    const supabase = await createRouteHandlerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return createErrorResponse('未授权访问', 401);
    }

    console.log(`[AI Quick Analyze] ${requestId} - Request started`, {
      userId: user.id,
      type: body.type,
      textLength: body.text.length,
      hasContext: !!body.context,
    });

    try {
      const analyzer = new QuickAnalyzer();

      const result = await analyzer.analyze(
        {
          text: body.text,
          type: body.type,
          context: body.context,
        },
        user.id
      );

      const duration = Date.now() - startTime;
      console.log(`[AI Quick Analyze] ${requestId} - Request completed`, {
        userId: user.id,
        duration,
        type: result.type,
        detectedType: result.type === 'auto' ? result.content.detectedType : undefined,
      });

      return createSuccessResponse(result, 'AI分析完成');
    } catch (error) {
      const duration = Date.now() - startTime;

      const errorType =
        error instanceof SyntaxError
          ? 'JSON_PARSE_ERROR'
          : error instanceof TypeError
          ? 'TYPE_ERROR'
          : (error as any).code === 'ECONNREFUSED'
          ? 'NETWORK_ERROR'
          : 'UNKNOWN_ERROR';

      console.error(`[AI Quick Analyze] ${requestId} - Request failed`, {
        userId: user.id,
        duration,
        errorType,
        errorMessage: (error as Error).message,
        errorStack: process.env.NODE_ENV === 'development' ? (error as Error).stack : undefined,
      });
      throw error;
    }
  },
  {
    body: quickAnalyzeSchema,
  }
);