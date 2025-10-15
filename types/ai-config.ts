export interface AIModel {
  id: string;
  model_id: string;
  model_name: string;
  provider: string;
  category: 'flagship' | 'fast' | 'reasoning' | 'specialized';
  description: string | null;
  context_window: number | null;
  input_cost_per_1m: number | null;
  output_cost_per_1m: number | null;
  is_active: boolean;
  sort_order: number;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface AIFeatureConfig {
  id: string;
  feature_key: string;
  feature_name: string;
  description: string | null;
  category: 'project' | 'task' | 'analysis' | 'report' | 'chat' | 'other';
  selected_model_id: string | null;
  fallback_model_id: string | null;
  system_prompt: string;
  user_prompt_template: string;
  temperature: number;
  max_tokens: number;
  timeout_ms: number;
  is_enabled: boolean;
  allow_user_override: boolean;
  version: number;
  usage_count: number;
  last_used_at: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface AIFeatureConfigWithModels extends AIFeatureConfig {
  selected_model?: AIModel;
  fallback_model?: AIModel;
}

// 类型别名,用于兼容性
export type AIAvailableModel = AIModel;
export type AIConfigHistoryRecord = AIConfigHistory;

export interface AIConfigHistory {
  id: string;
  feature_config_id: string | null;
  feature_key: string;
  change_type: 'create' | 'update' | 'delete' | 'rollback';
  old_config: Record<string, unknown> | null;
  new_config: Record<string, unknown>;
  changed_by: string | null;
  change_reason: string | null;
  version_before: number | null;
  version_after: number | null;
  created_at: string;
}

export interface UpdateFeatureConfigRequest {
  selected_model_id?: string;
  fallback_model_id?: string;
  system_prompt?: string;
  user_prompt_template?: string;
  temperature?: number;
  max_tokens?: number;
  timeout_ms?: number;
  is_enabled?: boolean;
  updated_by?: string;
  change_reason?: string;
}

export interface TestConfigRequest {
  feature_key: string;
  test_input: Record<string, unknown>;
  use_fallback?: boolean;
}

export interface TestConfigResponse {
  success: boolean;
  result?: string;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
    estimated_cost: number;
  };
  model_used: string;
  execution_time_ms: number;
  error?: string;
}

export interface AIConfigStats {
  total_features: number;
  enabled_features: number;
  total_models: number;
  active_models: number;
  most_used_feature: {
    feature_key: string;
    feature_name: string;
    usage_count: number;
  } | null;
  total_usage_count: number;
  average_temperature: number;
}

export interface FeatureUsageLog {
  feature_key: string;
  model_used: string;
  tokens_used: number;
  cost: number;
  success: boolean;
  error_message?: string;
  execution_time_ms: number;
  timestamp: string;
}