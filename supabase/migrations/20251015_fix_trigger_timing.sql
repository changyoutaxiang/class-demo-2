-- 修复触发器时间点问题
-- 创建日期: 2025-10-15
-- 问题: BEFORE INSERT 触发器导致外键约束失败
-- 解决方案: 将 INSERT 的触发器改为 AFTER INSERT

-- ============================================================================
-- 步骤 1: 删除旧触发器
-- ============================================================================

DROP TRIGGER IF EXISTS trigger_log_ai_config_change ON ai_feature_configs;

-- ============================================================================
-- 步骤 2: 修改触发器函数
-- ============================================================================

DROP FUNCTION IF EXISTS log_ai_config_change();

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
    -- INSERT 时直接插入历史记录
    -- 此时 NEW.id 已经存在于 ai_feature_configs 表中（因为是 AFTER INSERT）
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
-- 步骤 3: 创建新触发器（分离 INSERT 和 UPDATE 的时间点）
-- ============================================================================

-- UPDATE 触发器：保持 BEFORE（需要在更新前修改 version）
CREATE TRIGGER trigger_log_ai_config_update
  BEFORE UPDATE ON ai_feature_configs
  FOR EACH ROW
  EXECUTE FUNCTION log_ai_config_change();

-- INSERT 触发器：改为 AFTER（避免外键约束问题）
CREATE TRIGGER trigger_log_ai_config_insert
  AFTER INSERT ON ai_feature_configs
  FOR EACH ROW
  EXECUTE FUNCTION log_ai_config_change();

-- ============================================================================
-- 验证修复
-- ============================================================================

-- 测试插入一条配置（测试完成后可删除）
-- INSERT INTO ai_feature_configs (feature_key, feature_name, description, category, system_prompt, user_prompt_template)
-- VALUES ('test_feature', '测试功能', '用于验证触发器修复', 'other', '测试系统提示词', '测试用户提示词模板');

-- 查询验证（应该能看到历史记录）
-- SELECT * FROM ai_config_history WHERE feature_key = 'test_feature';

-- 清理测试数据
-- DELETE FROM ai_feature_configs WHERE feature_key = 'test_feature';
