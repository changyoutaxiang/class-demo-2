import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import type { AIFeatureConfigWithModels, AIConfigStats } from '@/types/ai-config';

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);

    const category = searchParams.get('category');
    const enabledOnly = searchParams.get('enabled_only') === 'true';
    const includeModels = searchParams.get('include_models') !== 'false';
    const getStats = searchParams.get('stats') === 'true';

    if (getStats) {
      return getConfigStats(supabase);
    }

    let query = supabase
      .from('ai_feature_configs')
      .select(includeModels ? `
        *,
        selected_model:ai_available_models!selected_model_id(*),
        fallback_model:ai_available_models!fallback_model_id(*)
      ` : '*')
      .order('category', { ascending: true })
      .order('feature_name', { ascending: true });

    if (category) {
      query = query.eq('category', category);
    }

    if (enabledOnly) {
      query = query.eq('is_enabled', true);
    }

    const { data, error } = await query;

    if (error) {
      console.error('[API] Get features error:', error);
      return NextResponse.json(
        { error: 'Failed to fetch features' },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json({ features: [], groupedByCategory: {} });
    }

    // 显式类型处理以避免TypeScript推断问题
    const features = data.map(feature => {
      // Supabase 关联查询可能返回数组，需要规范化
      const featureObj = feature as unknown as AIFeatureConfigWithModels;
      return {
        ...featureObj,
        selected_model: Array.isArray(featureObj.selected_model) ? featureObj.selected_model[0] : featureObj.selected_model,
        fallback_model: Array.isArray(featureObj.fallback_model) ? featureObj.fallback_model[0] : featureObj.fallback_model,
      };
    });

    const groupedByCategory = features.reduce((acc, feature) => {
      if (!acc[feature.category]) {
        acc[feature.category] = [];
      }
      acc[feature.category].push(feature);
      return acc;
    }, {} as Record<string, AIFeatureConfigWithModels[]>);

    return NextResponse.json({
      features: features as AIFeatureConfigWithModels[],
      grouped: groupedByCategory,
      total: features.length,
    });
  } catch (error: unknown) {
    console.error('[API] Get features exception:', error);
    return NextResponse.json(
      { error: (error instanceof Error ? error.message : String(error)) || 'Internal server error' },
      { status: 500 }
    );
  }
}

async function getConfigStats(supabase: Awaited<ReturnType<typeof createClient>>): Promise<NextResponse> {
  try {
    const [
      { data: allFeatures, error: featuresError },
      { data: allModels, error: modelsError },
    ] = await Promise.all([
      supabase.from('ai_feature_configs').select('*'),
      supabase.from('ai_available_models').select('*'),
    ]);

    if (featuresError || modelsError) {
      throw new Error('Failed to fetch stats data');
    }

    const enabledFeatures = allFeatures?.filter((f: any) => f.is_enabled) || [];
    const activeModels = allModels?.filter((m: any) => m.is_active) || [];

    const mostUsedFeature = allFeatures
      ?.sort((a: any, b: any) => (b.usage_count || 0) - (a.usage_count || 0))[0];

    const totalUsageCount = allFeatures?.reduce((sum: number, f: any) => sum + (f.usage_count || 0), 0) || 0;
    const avgTemperature = allFeatures?.reduce((sum: number, f: any) => sum + f.temperature, 0) / allFeatures.length;

    const stats: AIConfigStats = {
      total_features: allFeatures?.length || 0,
      enabled_features: enabledFeatures.length,
      total_models: allModels?.length || 0,
      active_models: activeModels.length,
      most_used_feature: mostUsedFeature ? {
        feature_key: mostUsedFeature.feature_key,
        feature_name: mostUsedFeature.feature_name,
        usage_count: mostUsedFeature.usage_count || 0,
      } : null,
      total_usage_count: totalUsageCount,
      average_temperature: Math.round(avgTemperature * 100) / 100,
    };

    return NextResponse.json(stats);
  } catch (error: unknown) {
    console.error('[API] Get stats exception:', error);
    return NextResponse.json(
      { error: (error instanceof Error ? error.message : String(error)) || 'Failed to get stats' },
      { status: 500 }
    );
  }
}