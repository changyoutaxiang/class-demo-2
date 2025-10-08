-- ============================================================================
-- AI配置管理系统 - 第3部分：添加约束、触发器和RLS策略
-- 执行步骤：在第2部分执行成功后，复制此文件到 Supabase SQL Editor 执行
-- ============================================================================

-- ============================================================================
-- 1. 添加外键约束
-- ============================================================================

-- 删除可能存在的旧约束
ALTER TABLE ai_feature_configs DROP CONSTRAINT IF EXISTS fk_selected_model;
ALTER TABLE ai_feature_configs DROP CONSTRAINT IF EXISTS fk_fallback_model;
ALTER TABLE ai_config_history DROP CONSTRAINT IF EXISTS fk_feature_config;

-- 添加新约束
ALTER TABLE ai_feature_configs
  ADD CONSTRAINT fk_selected_model
  FOREIGN KEY (selected_model_id)
  REFERENCES ai_available_models(id)
  ON DELETE SET NULL;

ALTER TABLE ai_feature_configs
  ADD CONSTRAINT fk_fallback_model
  FOREIGN KEY (fallback_model_id)
  REFERENCES ai_available_models(id)
  ON DELETE SET NULL;

ALTER TABLE ai_config_history
  ADD CONSTRAINT fk_feature_config
  FOREIGN KEY (feature_config_id)
  REFERENCES ai_feature_configs(id)
  ON DELETE CASCADE;

-- ============================================================================
-- 2. 为所有功能配置设置默认模型
-- ============================================================================

-- 设置默认的选中模型（Gemini 2.5 Flash）
UPDATE ai_feature_configs
SET selected_model_id = (
  SELECT id FROM ai_available_models
  WHERE model_id = 'google/gemini-2.5-flash-preview-09-2025'
  LIMIT 1
)
WHERE selected_model_id IS NULL;

-- 设置默认的后备模型（GPT-5 Mini）
UPDATE ai_feature_configs
SET fallback_model_id = (
  SELECT id FROM ai_available_models
  WHERE model_id = 'openai/gpt-5-mini'
  LIMIT 1
)
WHERE fallback_model_id IS NULL;

-- ============================================================================
-- 3. 创建触发器函数
-- ============================================================================

-- 触发器函数：自动更新updated_at时间戳
CREATE OR REPLACE FUNCTION update_ai_config_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 触发器函数：自动记录配置变更历史
CREATE OR REPLACE FUNCTION log_ai_config_change()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    INSERT INTO ai_config_history (
      feature_config_id,
      feature_key,
      change_type,
      old_config,
      new_config,
      changed_by,
      version_before,
      version_after
    ) VALUES (
      NEW.id,
      NEW.feature_key,
      'update',
      to_jsonb(OLD),
      to_jsonb(NEW),
      NEW.updated_by,
      OLD.version,
      NEW.version
    );
    NEW.version = OLD.version + 1;
  ELSIF TG_OP = 'INSERT' THEN
    INSERT INTO ai_config_history (
      feature_config_id,
      feature_key,
      change_type,
      old_config,
      new_config,
      changed_by,
      version_before,
      version_after
    ) VALUES (
      NEW.id,
      NEW.feature_key,
      'create',
      NULL,
      to_jsonb(NEW),
      NEW.created_by,
      0,
      1
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 4. 创建触发器
-- ============================================================================

-- 删除可能存在的旧触发器
DROP TRIGGER IF EXISTS trigger_ai_models_updated ON ai_available_models;
DROP TRIGGER IF EXISTS trigger_ai_configs_updated ON ai_feature_configs;
DROP TRIGGER IF EXISTS trigger_log_ai_config_change ON ai_feature_configs;

-- 创建新触发器
CREATE TRIGGER trigger_ai_models_updated
  BEFORE UPDATE ON ai_available_models
  FOR EACH ROW
  EXECUTE FUNCTION update_ai_config_timestamp();

CREATE TRIGGER trigger_ai_configs_updated
  BEFORE UPDATE ON ai_feature_configs
  FOR EACH ROW
  EXECUTE FUNCTION update_ai_config_timestamp();

CREATE TRIGGER trigger_log_ai_config_change
  BEFORE INSERT OR UPDATE ON ai_feature_configs
  FOR EACH ROW
  EXECUTE FUNCTION log_ai_config_change();

-- ============================================================================
-- 5. 启用RLS并创建策略
-- ============================================================================

-- 启用RLS
ALTER TABLE ai_available_models ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_feature_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_config_history ENABLE ROW LEVEL SECURITY;

-- 删除可能存在的旧策略
DROP POLICY IF EXISTS "允许所有用户读取可用模型" ON ai_available_models;
DROP POLICY IF EXISTS "允许所有用户读取功能配置" ON ai_feature_configs;
DROP POLICY IF EXISTS "允许认证用户更新功能配置" ON ai_feature_configs;
DROP POLICY IF EXISTS "允许所有用户读取配置历史" ON ai_config_history;

-- 创建新策略
CREATE POLICY "允许所有用户读取可用模型"
  ON ai_available_models FOR SELECT
  USING (true);

CREATE POLICY "允许所有用户读取功能配置"
  ON ai_feature_configs FOR SELECT
  USING (true);

CREATE POLICY "允许认证用户更新功能配置"
  ON ai_feature_configs FOR UPDATE
  USING (auth.role() = 'authenticated');

CREATE POLICY "允许所有用户读取配置历史"
  ON ai_config_history FOR SELECT
  USING (true);

-- ============================================================================
-- 6. 验证数据
-- ============================================================================

-- 查看所有模型
SELECT
  model_name,
  provider,
  category,
  is_active
FROM ai_available_models
ORDER BY sort_order;

-- 查看所有功能配置（带模型名称）
SELECT
  fc.feature_key,
  fc.feature_name,
  fc.category,
  m.model_name as selected_model,
  fb.model_name as fallback_model,
  fc.is_enabled,
  fc.temperature,
  fc.max_tokens
FROM ai_feature_configs fc
LEFT JOIN ai_available_models m ON fc.selected_model_id = m.id
LEFT JOIN ai_available_models fb ON fc.fallback_model_id = fb.id
ORDER BY fc.category, fc.feature_key;

SELECT '✅ 第3部分执行完成：约束和RLS已设置' as status,
       '✅ AI配置管理系统安装完成！' as final_status;