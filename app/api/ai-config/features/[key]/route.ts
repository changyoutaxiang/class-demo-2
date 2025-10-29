import { logger } from '@/lib/utils/logger';
import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { unifiedAIService } from '@/lib/ai/unified-service';
import type { UpdateFeatureConfigRequest } from '@/types/ai-config';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  try {
    const { key } = await params;
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('ai_feature_configs')
      .select(`
        *,
        selected_model:ai_available_models!selected_model_id(*),
        fallback_model:ai_available_models!fallback_model_id(*)
      `)
      .eq('feature_key', key)
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: 'Feature not found' },
        { status: 404 }
      );
    }

    const feature = {
      ...data,
      selected_model: Array.isArray(data.selected_model) ? data.selected_model[0] : data.selected_model,
      fallback_model: Array.isArray(data.fallback_model) ? data.fallback_model[0] : data.fallback_model,
    };

    return NextResponse.json(feature);
  } catch (error: unknown) {
    logger.error('[API] Get feature error:', error);
    return NextResponse.json(
      { error: (error instanceof Error ? error.message : String(error)) || 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  try {
    const { key } = await params;
    const body: UpdateFeatureConfigRequest = await request.json();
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

    const updateData: any = {
      ...body,
      updated_by: user.email || user.id,
    };

    if (body.selected_model_id !== undefined) {
      const { data: model } = await supabase
        .from('ai_available_models')
        .select('id')
        .eq('id', body.selected_model_id)
        .single();

      if (!model) {
        return NextResponse.json(
          { error: 'Invalid selected_model_id' },
          { status: 400 }
        );
      }
    }

    if (body.fallback_model_id !== undefined) {
      const { data: model } = await supabase
        .from('ai_available_models')
        .select('id')
        .eq('id', body.fallback_model_id)
        .single();

      if (!model) {
        return NextResponse.json(
          { error: 'Invalid fallback_model_id' },
          { status: 400 }
        );
      }
    }

    const { data, error } = await supabase
      .from('ai_feature_configs')
      .update(updateData)
      .eq('feature_key', key)
      .select(`
        *,
        selected_model:ai_available_models!selected_model_id(*),
        fallback_model:ai_available_models!fallback_model_id(*)
      `)
      .single();

    if (error) {
      logger.error('[API] Update feature error:', error);
      return NextResponse.json(
        { error: 'Failed to update feature' },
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
      message: 'Feature configuration updated successfully',
    });
  } catch (error: unknown) {
    logger.error('[API] Update feature exception:', error);
    return NextResponse.json(
      { error: (error instanceof Error ? error.message : String(error)) || 'Internal server error' },
      { status: 500 }
    );
  }
}