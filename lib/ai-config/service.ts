/**
 * AI 配置服务层
 * 统一封装 Supabase 请求和错误处理
 */

import { createClient } from '@/lib/supabase/server';
import type {
  AIFeatureConfigWithModels,
  AIConfigStats,
  AIAvailableModel,
  AIConfigHistoryRecord
} from '@/types/ai-config';

/**
 * 服务层错误类
 */
export class AIConfigServiceError extends Error {
  constructor(
    message: string,
    public code: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'AIConfigServiceError';
  }
}

/**
 * 数据规范化工具函数
 * Supabase 关联查询可能返回数组,需要规范化为单个对象
 */
function normalizeFeatureData(feature: any): AIFeatureConfigWithModels {
  return {
    ...feature,
    selected_model: Array.isArray(feature.selected_model)
      ? feature.selected_model[0] || null
      : feature.selected_model,
    fallback_model: Array.isArray(feature.fallback_model)
      ? feature.fallback_model[0] || null
      : feature.fallback_model,
  };
}

/**
 * 获取所有 AI 功能配置
 */
export async function getFeatures(params?: {
  category?: string;
  enabledOnly?: boolean;
  includeModels?: boolean;
}): Promise<AIFeatureConfigWithModels[]> {
  try {
    const supabase = await createClient();
    const { category, enabledOnly = false, includeModels = true } = params || {};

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
      throw new AIConfigServiceError(
        'Failed to fetch features',
        'FETCH_FEATURES_ERROR',
        error
      );
    }

    if (!data) {
      return [];
    }

    // 规范化数据
    return data.map(normalizeFeatureData);
  } catch (error) {
    if (error instanceof AIConfigServiceError) {
      throw error;
    }
    throw new AIConfigServiceError(
      'Unexpected error fetching features',
      'UNKNOWN_ERROR',
      error
    );
  }
}

/**
 * 获取单个功能配置
 */
export async function getFeatureByKey(
  featureKey: string
): Promise<AIFeatureConfigWithModels | null> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('ai_feature_configs')
      .select(`
        *,
        selected_model:ai_available_models!selected_model_id(*),
        fallback_model:ai_available_models!fallback_model_id(*)
      `)
      .eq('feature_key', featureKey)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null; // Not found
      }
      throw new AIConfigServiceError(
        `Failed to fetch feature: ${featureKey}`,
        'FETCH_FEATURE_ERROR',
        error
      );
    }

    if (!data) {
      return null;
    }

    // 规范化数据
    return normalizeFeatureData(data);
  } catch (error) {
    if (error instanceof AIConfigServiceError) {
      throw error;
    }
    throw new AIConfigServiceError(
      'Unexpected error fetching feature',
      'UNKNOWN_ERROR',
      error
    );
  }
}

/**
 * 更新功能配置
 */
export async function updateFeature(
  featureKey: string,
  updates: Partial<AIFeatureConfigWithModels>,
  operatorId: string,
  reason?: string
): Promise<AIFeatureConfigWithModels> {
  try {
    const supabase = await createClient();

    // 1. 获取当前配置作为历史记录
    const current = await getFeatureByKey(featureKey);
    if (!current) {
      throw new AIConfigServiceError(
        `Feature not found: ${featureKey}`,
        'FEATURE_NOT_FOUND'
      );
    }

    // 2. 更新配置
    const { data: updated, error: updateError } = await supabase
      .from('ai_feature_configs')
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq('feature_key', featureKey)
      .select(`
        *,
        selected_model:ai_available_models!selected_model_id(*),
        fallback_model:ai_available_models!fallback_model_id(*)
      `)
      .single();

    if (updateError) {
      throw new AIConfigServiceError(
        `Failed to update feature: ${featureKey}`,
        'UPDATE_FEATURE_ERROR',
        updateError
      );
    }

    // 3. 记录历史
    await createConfigHistory({
      feature_key: featureKey,
      version_number: (current.version ?? 0) + 1,
      config_snapshot: current,
      changed_by: operatorId,
      change_reason: reason,
    });

    // 4. 规范化并返回
    return normalizeFeatureData(updated);
  } catch (error) {
    if (error instanceof AIConfigServiceError) {
      throw error;
    }
    throw new AIConfigServiceError(
      'Unexpected error updating feature',
      'UNKNOWN_ERROR',
      error
    );
  }
}

/**
 * 获取统计数据
 */
export async function getStats(): Promise<AIConfigStats> {
  try {
    const supabase = await createClient();

    const [
      { data: allFeatures, error: featuresError },
      { data: allModels, error: modelsError },
    ] = await Promise.all([
      supabase.from('ai_feature_configs').select('*'),
      supabase.from('ai_available_models').select('*'),
    ]);

    if (featuresError || modelsError) {
      throw new AIConfigServiceError(
        'Failed to fetch stats data',
        'FETCH_STATS_ERROR',
        { featuresError, modelsError }
      );
    }

    const enabledFeatures = allFeatures?.filter(f => f.is_enabled) || [];
    const activeModels = allModels?.filter(m => m.is_active) || [];

    const mostUsedFeature = allFeatures
      ?.sort((a, b) => (b.usage_count || 0) - (a.usage_count || 0))[0];

    const totalUsageCount = allFeatures?.reduce((sum, f) => sum + (f.usage_count || 0), 0) || 0;
    const avgTemperature = allFeatures && allFeatures.length > 0
      ? allFeatures.reduce((sum, f) => sum + f.temperature, 0) / allFeatures.length
      : 0;

    return {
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
  } catch (error) {
    if (error instanceof AIConfigServiceError) {
      throw error;
    }
    throw new AIConfigServiceError(
      'Unexpected error fetching stats',
      'UNKNOWN_ERROR',
      error
    );
  }
}

/**
 * 获取所有可用模型
 */
export async function getAvailableModels(params?: {
  activeOnly?: boolean;
  category?: string;
}): Promise<AIAvailableModel[]> {
  try {
    const supabase = await createClient();
    const { activeOnly = false, category } = params || {};

    let query = supabase
      .from('ai_available_models')
      .select('*')
      .order('provider', { ascending: true })
      .order('model_name', { ascending: true });

    if (activeOnly) {
      query = query.eq('is_active', true);
    }

    if (category) {
      query = query.eq('category', category);
    }

    const { data, error } = await query;

    if (error) {
      throw new AIConfigServiceError(
        'Failed to fetch available models',
        'FETCH_MODELS_ERROR',
        error
      );
    }

    return data || [];
  } catch (error) {
    if (error instanceof AIConfigServiceError) {
      throw error;
    }
    throw new AIConfigServiceError(
      'Unexpected error fetching models',
      'UNKNOWN_ERROR',
      error
    );
  }
}

/**
 * 获取配置历史记录
 */
export async function getConfigHistory(
  featureKey: string,
  limit = 20
): Promise<AIConfigHistoryRecord[]> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('ai_config_history')
      .select('*')
      .eq('feature_key', featureKey)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      throw new AIConfigServiceError(
        `Failed to fetch history for: ${featureKey}`,
        'FETCH_HISTORY_ERROR',
        error
      );
    }

    return data || [];
  } catch (error) {
    if (error instanceof AIConfigServiceError) {
      throw error;
    }
    throw new AIConfigServiceError(
      'Unexpected error fetching history',
      'UNKNOWN_ERROR',
      error
    );
  }
}

/**
 * 创建配置历史记录
 */
async function createConfigHistory(record: {
  feature_key: string;
  version_number: number;
  config_snapshot: unknown;
  changed_by: string;
  change_reason?: string;
}): Promise<void> {
  try {
    const supabase = await createClient();

    const { error } = await supabase
      .from('ai_config_history')
      .insert({
        ...record,
        created_at: new Date().toISOString(),
      });

    if (error) {
      throw new AIConfigServiceError(
        'Failed to create history record',
        'CREATE_HISTORY_ERROR',
        error
      );
    }
  } catch (error) {
    if (error instanceof AIConfigServiceError) {
      throw error;
    }
    throw new AIConfigServiceError(
      'Unexpected error creating history',
      'UNKNOWN_ERROR',
      error
    );
  }
}

/**
 * 回滚到指定版本
 */
export async function rollbackToVersion(
  featureKey: string,
  versionNumber: number,
  operatorId: string,
  reason: string
): Promise<AIFeatureConfigWithModels> {
  try {
    const supabase = await createClient();

    // 1. 获取目标版本的配置快照
    const { data: historyRecord, error: historyError } = await supabase
      .from('ai_config_history')
      .select('config_snapshot')
      .eq('feature_key', featureKey)
      .eq('version_number', versionNumber)
      .single();

    if (historyError || !historyRecord) {
      throw new AIConfigServiceError(
        `Version ${versionNumber} not found for feature: ${featureKey}`,
        'VERSION_NOT_FOUND',
        historyError
      );
    }

    const snapshot = historyRecord.config_snapshot as Partial<AIFeatureConfigWithModels>;

    // 2. 使用 updateFeature 执行回滚（会自动记录历史）
    return await updateFeature(
      featureKey,
      snapshot,
      operatorId,
      `Rollback to version ${versionNumber}: ${reason}`
    );
  } catch (error) {
    if (error instanceof AIConfigServiceError) {
      throw error;
    }
    throw new AIConfigServiceError(
      'Unexpected error during rollback',
      'UNKNOWN_ERROR',
      error
    );
  }
}

/**
 * 测试 AI 配置
 */
export async function testConfig(
  featureKey: string,
  testInput: unknown
): Promise<{
  success: boolean;
  output?: unknown;
  error?: string;
  usage?: {
    tokens: number;
    cost: number;
    duration: number;
  };
}> {
  try {
    const response = await fetch(`/api/ai-config/features/${featureKey}/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input: testInput }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      return {
        success: false,
        error: errorData.error || 'Test failed',
      };
    }

    return await response.json();
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}
