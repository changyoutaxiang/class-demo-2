import { logger } from '@/lib/utils/logger';
import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { unifiedAIService } from '@/lib/ai/unified-service';
import type { TestConfigRequest, TestConfigResponse } from '@/types/ai-config';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  try {
    const { key } = await params;
    const body: Omit<TestConfigRequest, 'feature_key'> = await request.json();

    if (!body.test_input || typeof body.test_input !== 'object') {
      return NextResponse.json(
        { error: 'test_input is required and must be an object' },
        { status: 400 }
      );
    }

    const startTime = Date.now();

    try {
      const result = await unifiedAIService.callAI(key, body.test_input, {
        useFallback: body.use_fallback,
      });

      const response: TestConfigResponse = {
        success: true,
        result: result.result,
        usage: {
          prompt_tokens: result.usage.promptTokens,
          completion_tokens: result.usage.completionTokens,
          total_tokens: result.usage.totalTokens,
          estimated_cost: result.usage.estimatedCost,
        },
        model_used: result.modelUsed,
        execution_time_ms: result.executionTimeMs,
      };

      return NextResponse.json(response);
    } catch (aiError: unknown) {
      const response: TestConfigResponse = {
        success: false,
        model_used: 'unknown',
        execution_time_ms: Date.now() - startTime,
        error: (aiError as Error).message || 'AI call failed',
      };

      return NextResponse.json(response, { status: 500 });
    }
  } catch (error: unknown) {
    logger.error('[API] Test config exception:', error);
    return NextResponse.json(
      { error: (error instanceof Error ? (error as Error).message : String(error)) || 'Internal server error' },
      { status: 500 }
    );
  }
}