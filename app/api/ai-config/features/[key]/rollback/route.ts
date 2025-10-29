import { logger } from '@/lib/utils/logger';
import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { unifiedAIService } from '@/lib/ai/unified-service';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  try {
    const { key } = await params;
    const { version_to_restore } = await request.json();

    if (!version_to_restore || typeof version_to_restore !== 'number') {
      return NextResponse.json(
        { error: 'version_to_restore is required and must be a number' },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { data: historyRecord, error: historyError } = await supabase
      .from('ai_config_history')
      .select('*')
      .eq('feature_key', key)
      .eq('version_after', version_to_restore)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (historyError || !historyRecord) {
      return NextResponse.json(
        { error: 'History version not found' },
        { status: 404 }
      );
    }

    const configToRestore = historyRecord.new_config;

    const {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      id,
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      created_at,
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      updated_at,
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      version,
      ...restoreData
    } = configToRestore;

    const { data: currentConfig, error: currentError } = await supabase
      .from('ai_feature_configs')
      .select('*')
      .eq('feature_key', key)
      .single();

    if (currentError || !currentConfig) {
      return NextResponse.json(
        { error: 'Current config not found' },
        { status: 404 }
      );
    }

    await supabase.from('ai_config_history').insert({
      feature_config_id: currentConfig.id,
      feature_key: key,
      change_type: 'rollback',
      old_config: currentConfig,
      new_config: { ...restoreData, version: currentConfig.version + 1 },
      changed_by: user.email || user.id,
      change_reason: `Rolled back to version ${version_to_restore}`,
      version_before: currentConfig.version,
      version_after: currentConfig.version + 1,
    });

    const { data, error } = await supabase
      .from('ai_feature_configs')
      .update({
        ...restoreData,
        version: currentConfig.version + 1,
        updated_by: user.email || user.id,
      })
      .eq('feature_key', key)
      .select(`
        *,
        selected_model:ai_available_models!selected_model_id(*),
        fallback_model:ai_available_models!fallback_model_id(*)
      `)
      .single();

    if (error) {
      logger.error('[API] Rollback error:', error);
      return NextResponse.json(
        { error: 'Failed to rollback configuration' },
        { status: 500 }
      );
    }

    unifiedAIService.clearCache(key);

    const feature = {
      ...data,
      selected_model: Array.isArray(data.selected_model) ? data.selected_model[0] : data.selected_model,
      fallback_model: Array.isArray(data.fallback_model) ? data.fallback_model[0] : data.fallback_model,
    };

    return NextResponse.json({
      success: true,
      feature,
      message: `Successfully rolled back to version ${version_to_restore}`,
    });
  } catch (error: unknown) {
    logger.error('[API] Rollback exception:', error);
    return NextResponse.json(
      { error: (error instanceof Error ? error.message : String(error)) || 'Internal server error' },
      { status: 500 }
    );
  }
}