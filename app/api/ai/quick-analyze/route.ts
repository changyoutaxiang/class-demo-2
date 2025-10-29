import { logger } from '@/lib/utils/logger';
import { NextRequest, NextResponse } from 'next/server';

import { withValidation, createSuccessResponse, createErrorResponse } from '@/lib/validations/middleware';
import { quickAnalyzeSchema } from '@/lib/validations/api';
import { withAuth } from '@/lib/middleware/with-auth';
import { QuickAnalyzeRequest } from '@/types/quick-create';
import { QuickAnalyzer } from '@/lib/ai/quick-create/analyzer';

export const POST = withAuth(async (request, { user }) => {
  try {
    const body: QuickAnalyzeRequest = await request.json();

    if (!body) {
      return createErrorResponse('请求体不能为空', 400);
    }
    const startTime = Date.now();
    const requestId = crypto.randomUUID();

    logger.info(`[AI Quick Analyze] ${requestId} - Request started`, {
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
      logger.info(`[AI Quick Analyze] ${requestId} - Request completed`, {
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

      logger.error(`[AI Quick Analyze] ${requestId} - Request failed`, {
        userId: user.id,
        duration,
        errorType,
        errorMessage: (error as Error).message,
        errorStack: process.env.NODE_ENV === 'development' ? (error as Error).stack : undefined,
      });
      throw error;
    }
  } catch (error: any) {
    logger.error('[AI Quick Analyze] Error:', error);
    return createErrorResponse(error.message || '分析失败', 500);
  }
});