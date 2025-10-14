-- 时区对齐功能: 创建独立的 user_settings 表
-- 创建时间: 2025-10-14
-- 功能: 存储用户设置（包括时区偏好），与 AI 偏好学习表（user_preferences）分离
-- 原因: user_preferences 表是为 AI 功能设计的，不适合存储通用用户设置

-- ============================================
-- 1. 创建 user_settings 表
-- ============================================
CREATE TABLE IF NOT EXISTS user_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,

  -- 时区设置
  timezone_mode VARCHAR(20) DEFAULT 'auto' CHECK (timezone_mode IN ('auto', 'manual')),
  timezone_value VARCHAR(100),
  timezone_updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  -- 其他用户设置可以在这里扩展
  -- 例如: theme, language, notification_preferences 等

  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- 2. 添加注释
-- ============================================
COMMENT ON TABLE user_settings IS '用户设置表，存储用户的个人配置（时区、主题、语言等）';
COMMENT ON COLUMN user_settings.user_id IS '用户ID，关联到 auth.users，一个用户只能有一条设置记录';
COMMENT ON COLUMN user_settings.timezone_mode IS '时区模式：auto（自动检测浏览器时区）或 manual（手动指定 IANA 时区）';
COMMENT ON COLUMN user_settings.timezone_value IS 'IANA 时区标识符，例如 Asia/Shanghai、Africa/Cairo、UTC。仅在 manual 模式时有值';
COMMENT ON COLUMN user_settings.timezone_updated_at IS '时区偏好最后更新时间，由触发器自动维护';

-- ============================================
-- 3. 数据一致性约束
-- ============================================
-- manual 模式必须有 timezone_value
ALTER TABLE user_settings
ADD CONSTRAINT check_timezone_manual_has_value
CHECK (
  (timezone_mode = 'manual' AND timezone_value IS NOT NULL AND timezone_value != '')
  OR timezone_mode = 'auto'
);

-- 时区值格式验证 (IANA 时区标识符)
-- 格式: Area/Location 或 Area/Location/City
-- 首字母大写，允许字母、数字、下划线、加号、减号
-- 特殊值: UTC, GMT
ALTER TABLE user_settings
ADD CONSTRAINT check_timezone_value_format
CHECK (
  timezone_value IS NULL
  OR timezone_value IN ('UTC', 'GMT')
  OR timezone_value ~ '^[A-Z][A-Za-z0-9_+-]+/[A-Z][A-Za-z0-9_+-]+(/[A-Z][A-Za-z0-9_+-]+)?$'
);

-- ============================================
-- 4. 创建索引
-- ============================================
-- 索引用于 user_id 快速查询（虽然有 UNIQUE 约束已自动创建索引）
CREATE INDEX IF NOT EXISTS idx_user_settings_user_id ON user_settings(user_id);

-- 索引用于 timezone_mode 统计查询
CREATE INDEX IF NOT EXISTS idx_user_settings_timezone_mode
ON user_settings(timezone_mode)
WHERE timezone_mode IS NOT NULL;

-- 索引用于 timezone_value 分组查询
CREATE INDEX IF NOT EXISTS idx_user_settings_timezone_value
ON user_settings(timezone_value)
WHERE timezone_value IS NOT NULL;

-- ============================================
-- 5. 自动更新 timezone_updated_at 触发器
-- ============================================
CREATE OR REPLACE FUNCTION update_user_settings_timezone_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  IF (OLD.timezone_mode IS DISTINCT FROM NEW.timezone_mode)
     OR (OLD.timezone_value IS DISTINCT FROM NEW.timezone_value) THEN
    NEW.timezone_updated_at = NOW();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_timezone_updated_at ON user_settings;
CREATE TRIGGER trigger_update_timezone_updated_at
BEFORE UPDATE ON user_settings
FOR EACH ROW
EXECUTE FUNCTION update_user_settings_timezone_updated_at();

-- ============================================
-- 6. 自动更新 updated_at 触发器
-- ============================================
CREATE OR REPLACE FUNCTION update_user_settings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_user_settings_updated_at ON user_settings;
CREATE TRIGGER trigger_update_user_settings_updated_at
BEFORE UPDATE ON user_settings
FOR EACH ROW
EXECUTE FUNCTION update_user_settings_updated_at();

-- ============================================
-- 7. 为既有用户初始化设置记录
-- ============================================
-- 使用 LEFT JOIN 优化性能
INSERT INTO user_settings (user_id, timezone_mode, timezone_value)
SELECT
  u.id,
  'auto',
  NULL
FROM auth.users u
LEFT JOIN user_settings us ON u.id = us.user_id
WHERE us.user_id IS NULL
ON CONFLICT (user_id) DO NOTHING;

-- ============================================
-- 8. 为新用户自动创建设置记录
-- ============================================
CREATE OR REPLACE FUNCTION init_user_settings()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO user_settings (user_id, timezone_mode, timezone_value)
  VALUES (NEW.id, 'auto', NULL)
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_init_user_settings ON auth.users;
CREATE TRIGGER trigger_init_user_settings
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION init_user_settings();

-- ============================================
-- 9. RLS (Row Level Security) 策略
-- ============================================
-- 启用 RLS
ALTER TABLE user_settings ENABLE ROW LEVEL SECURITY;

-- 用户只能查看自己的设置
CREATE POLICY "Users can view their own settings"
ON user_settings
FOR SELECT
USING (auth.uid() = user_id);

-- 用户只能更新自己的设置
CREATE POLICY "Users can update their own settings"
ON user_settings
FOR UPDATE
USING (auth.uid() = user_id);

-- 用户只能插入自己的设置
CREATE POLICY "Users can insert their own settings"
ON user_settings
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- 用户只能删除自己的设置
CREATE POLICY "Users can delete their own settings"
ON user_settings
FOR DELETE
USING (auth.uid() = user_id);

-- ============================================
-- 10. 使用示例
-- ============================================
/*
-- 查询用户设置
SELECT * FROM user_settings WHERE user_id = 'xxx';

-- 更新为自动模式
UPDATE user_settings
SET timezone_mode = 'auto', timezone_value = NULL
WHERE user_id = 'xxx';

-- 更新为手动模式 (北京时间)
UPDATE user_settings
SET timezone_mode = 'manual', timezone_value = 'Asia/Shanghai'
WHERE user_id = 'xxx';

-- 查询使用手动时区的用户分布
SELECT timezone_value, COUNT(*) as user_count
FROM user_settings
WHERE timezone_mode = 'manual'
GROUP BY timezone_value
ORDER BY user_count DESC;
*/

-- ============================================
-- 11. 回滚脚本 (保留备用)
-- ============================================
/*
-- 如需回滚，执行以下 SQL:
DROP TRIGGER IF EXISTS trigger_init_user_settings ON auth.users;
DROP FUNCTION IF EXISTS init_user_settings();
DROP TRIGGER IF EXISTS trigger_update_user_settings_updated_at ON user_settings;
DROP FUNCTION IF EXISTS update_user_settings_updated_at();
DROP TRIGGER IF EXISTS trigger_update_timezone_updated_at ON user_settings;
DROP FUNCTION IF EXISTS update_user_settings_timezone_updated_at();
DROP INDEX IF EXISTS idx_user_settings_timezone_value;
DROP INDEX IF EXISTS idx_user_settings_timezone_mode;
DROP INDEX IF EXISTS idx_user_settings_user_id;
ALTER TABLE user_settings DROP CONSTRAINT IF EXISTS check_timezone_value_format;
ALTER TABLE user_settings DROP CONSTRAINT IF EXISTS check_timezone_manual_has_value;
DROP TABLE IF EXISTS user_settings;
*/
