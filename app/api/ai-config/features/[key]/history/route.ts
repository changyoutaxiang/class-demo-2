import { logger } from '@/lib/utils/logger';
import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  try {
    const { key } = await params;
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '20');

    const supabase = await createClient();

    const { data, error } = await supabase
      .from('ai_config_history')
      .select('*')
      .eq('feature_key', key)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      logger.error('[API] Get history error:', error);
      return NextResponse.json(
        { error: 'Failed to fetch history' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      history: data || [],
      total: data?.length || 0,
    });
  } catch (error: unknown) {
    logger.error('[API] Get history exception:', error);
    return NextResponse.json(
      { error: (error instanceof Error ? error.message : String(error)) || 'Internal server error' },
      { status: 500 }
    );
  }
}