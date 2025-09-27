-- ============================================================================
-- AI配置管理系统 - 第1部分：创建数据表
-- 执行步骤：复制此文件内容到 Supabase SQL Editor 并执行
-- ============================================================================

-- 清理已存在的表（如果需要重新创建）
-- DROP TABLE IF EXISTS ai_config_history CASCADE;
-- DROP TABLE IF EXISTS ai_feature_configs CASCADE;
-- DROP TABLE IF EXISTS ai_available_models CASCADE;

-- ============================================================================
-- 表1: ai_available_models - 可用AI模型库
-- ============================================================================
CREATE TABLE IF NOT EXISTS ai_available_models (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id TEXT UNIQUE NOT NULL,
  model_name TEXT NOT NULL,
  provider TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('flagship', 'fast', 'reasoning', 'specialized')),
  description TEXT,
  context_window INTEGER,
  input_cost_per_1m DECIMAL(10, 6),
  output_cost_per_1m DECIMAL(10, 6),
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 表2: ai_feature_configs - AI功能配置表
-- ============================================================================
CREATE TABLE IF NOT EXISTS ai_feature_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feature_key TEXT UNIQUE NOT NULL,
  feature_name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL CHECK (category IN ('project', 'task', 'analysis', 'report', 'chat', 'other')),
  selected_model_id UUID,
  fallback_model_id UUID,
  system_prompt TEXT NOT NULL,
  user_prompt_template TEXT NOT NULL,
  temperature DECIMAL(3, 2) DEFAULT 0.70 CHECK (temperature >= 0 AND temperature <= 1),
  max_tokens INTEGER DEFAULT 2000 CHECK (max_tokens > 0),
  timeout_ms INTEGER DEFAULT 30000,
  is_enabled BOOLEAN DEFAULT true,
  allow_user_override BOOLEAN DEFAULT false,
  version INTEGER DEFAULT 1,
  usage_count INTEGER DEFAULT 0,
  last_used_at TIMESTAMPTZ,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 表3: ai_config_history - 配置变更历史
-- ============================================================================
CREATE TABLE IF NOT EXISTS ai_config_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feature_config_id UUID,
  feature_key TEXT NOT NULL,
  change_type TEXT NOT NULL CHECK (change_type IN ('create', 'update', 'delete', 'rollback')),
  old_config JSONB,
  new_config JSONB NOT NULL,
  changed_by TEXT,
  change_reason TEXT,
  version_before INTEGER,
  version_after INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 创建索引
-- ============================================================================

-- ai_available_models索引
CREATE INDEX IF NOT EXISTS idx_ai_models_provider ON ai_available_models(provider) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_ai_models_category ON ai_available_models(category) WHERE is_active = true;

-- ai_feature_configs索引
CREATE INDEX IF NOT EXISTS idx_ai_configs_category ON ai_feature_configs(category);
CREATE INDEX IF NOT EXISTS idx_ai_configs_enabled ON ai_feature_configs(is_enabled) WHERE is_enabled = true;
CREATE INDEX IF NOT EXISTS idx_ai_configs_model ON ai_feature_configs(selected_model_id);
CREATE INDEX IF NOT EXISTS idx_ai_configs_updated ON ai_feature_configs(updated_at DESC);

-- ai_config_history索引
CREATE INDEX IF NOT EXISTS idx_ai_history_feature ON ai_config_history(feature_config_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_history_key ON ai_config_history(feature_key, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_history_user ON ai_config_history(changed_by, created_at DESC);

-- ============================================================================
-- 添加外键约束（在数据插入后执行）
-- ============================================================================

-- 暂时不添加外键，等数据插入后再添加
-- ALTER TABLE ai_feature_configs ADD CONSTRAINT fk_selected_model FOREIGN KEY (selected_model_id) REFERENCES ai_available_models(id) ON DELETE SET NULL;
-- ALTER TABLE ai_feature_configs ADD CONSTRAINT fk_fallback_model FOREIGN KEY (fallback_model_id) REFERENCES ai_available_models(id) ON DELETE SET NULL;
-- ALTER TABLE ai_config_history ADD CONSTRAINT fk_feature_config FOREIGN KEY (feature_config_id) REFERENCES ai_feature_configs(id) ON DELETE CASCADE;

SELECT '✅ 第1部分执行完成：数据表已创建' as status;