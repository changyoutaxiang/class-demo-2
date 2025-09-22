-- 优化记事本版本历史功能
-- 1. 添加配置控制版本保存策略
-- 2. 创建触发器自动管理版本
-- 3. 添加版本清理策略

-- 创建版本配置表
CREATE TABLE IF NOT EXISTS notebook_version_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  min_interval_seconds INTEGER DEFAULT 300, -- 最小保存间隔（5分钟）
  max_versions_per_notebook INTEGER DEFAULT 50, -- 每个记事本最多保存版本数
  auto_cleanup_enabled BOOLEAN DEFAULT true, -- 是否启用自动清理
  cleanup_keep_days INTEGER DEFAULT 90, -- 保留最近N天的版本
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 插入默认配置
INSERT INTO notebook_version_config (
  min_interval_seconds,
  max_versions_per_notebook,
  auto_cleanup_enabled,
  cleanup_keep_days
) VALUES (
  300, -- 5分钟
  50,  -- 最多50个版本
  true,
  90   -- 保留90天
) ON CONFLICT DO NOTHING;

-- 创建函数：智能保存版本（避免频繁保存）
CREATE OR REPLACE FUNCTION smart_save_notebook_version()
RETURNS TRIGGER AS $$
DECLARE
  last_version_time TIMESTAMPTZ;
  min_interval INTEGER;
  should_save BOOLEAN := false;
  current_version_count INTEGER;
  max_versions INTEGER;
BEGIN
  -- 只在内容变化时处理
  IF OLD.content IS DISTINCT FROM NEW.content THEN
    -- 获取配置
    SELECT min_interval_seconds, max_versions_per_notebook
    INTO min_interval, max_versions
    FROM notebook_version_config
    LIMIT 1;

    -- 如果没有配置，使用默认值
    IF min_interval IS NULL THEN
      min_interval := 300; -- 5分钟
      max_versions := 50;
    END IF;

    -- 获取最近版本的时间
    SELECT created_at INTO last_version_time
    FROM notebook_versions
    WHERE notebook_id = NEW.id
    ORDER BY created_at DESC
    LIMIT 1;

    -- 判断是否应该保存版本
    IF last_version_time IS NULL THEN
      -- 第一次保存
      should_save := true;
    ELSIF EXTRACT(EPOCH FROM (NOW() - last_version_time)) > min_interval THEN
      -- 距离上次保存超过最小间隔
      should_save := true;
    ELSIF LENGTH(NEW.content) - LENGTH(OLD.content) > 500 THEN
      -- 内容变化超过500字符（重要更改）
      should_save := true;
    END IF;

    -- 如果应该保存版本
    IF should_save THEN
      -- 保存当前版本到历史
      INSERT INTO notebook_versions (
        notebook_id,
        version,
        title,
        content,
        change_summary,
        created_at
      ) VALUES (
        OLD.id,
        COALESCE(OLD.version, 1),
        OLD.title,
        OLD.content,
        CASE
          WHEN LENGTH(NEW.content) > LENGTH(OLD.content) THEN
            '添加了 ' || (LENGTH(NEW.content) - LENGTH(OLD.content)) || ' 个字符'
          WHEN LENGTH(NEW.content) < LENGTH(OLD.content) THEN
            '删除了 ' || (LENGTH(OLD.content) - LENGTH(NEW.content)) || ' 个字符'
          ELSE
            '内容修改'
        END,
        NOW()
      );

      -- 更新版本号
      NEW.version := COALESCE(OLD.version, 1) + 1;

      -- 检查版本数量，清理旧版本
      SELECT COUNT(*) INTO current_version_count
      FROM notebook_versions
      WHERE notebook_id = NEW.id;

      IF current_version_count > max_versions THEN
        -- 删除最旧的版本（保留最新的max_versions个）
        DELETE FROM notebook_versions
        WHERE notebook_id = NEW.id
        AND id IN (
          SELECT id FROM notebook_versions
          WHERE notebook_id = NEW.id
          ORDER BY created_at ASC
          LIMIT (current_version_count - max_versions)
        );
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 删除旧触发器（如果存在）
DROP TRIGGER IF EXISTS smart_notebook_version_trigger ON notebooks;

-- 创建新触发器
CREATE TRIGGER smart_notebook_version_trigger
BEFORE UPDATE ON notebooks
FOR EACH ROW
EXECUTE FUNCTION smart_save_notebook_version();

-- 创建函数：清理旧版本
CREATE OR REPLACE FUNCTION cleanup_old_notebook_versions()
RETURNS void AS $$
DECLARE
  cleanup_days INTEGER;
  cleanup_enabled BOOLEAN;
BEGIN
  -- 获取清理配置
  SELECT auto_cleanup_enabled, cleanup_keep_days
  INTO cleanup_enabled, cleanup_days
  FROM notebook_version_config
  LIMIT 1;

  -- 如果启用清理
  IF cleanup_enabled THEN
    -- 删除超过保留天数的版本
    DELETE FROM notebook_versions
    WHERE created_at < NOW() - INTERVAL '1 day' * cleanup_days
    AND id NOT IN (
      -- 保留每个记事本的第一个和最后一个版本
      (SELECT DISTINCT ON (notebook_id) id
      FROM notebook_versions
      ORDER BY notebook_id, created_at ASC)
      UNION
      (SELECT DISTINCT ON (notebook_id) id
      FROM notebook_versions
      ORDER BY notebook_id, created_at DESC)
    );

    RAISE NOTICE '已清理 % 个旧版本', FOUND;
  END IF;
END;
$$ LANGUAGE plpgsql;

-- 创建定时任务（需要pg_cron扩展，如果没有可以手动执行）
-- CREATE EXTENSION IF NOT EXISTS pg_cron;
-- SELECT cron.schedule('cleanup-notebook-versions', '0 2 * * *', 'SELECT cleanup_old_notebook_versions()');

-- 创建版本比较视图
CREATE OR REPLACE VIEW notebook_version_comparison AS
SELECT
  v1.notebook_id,
  v1.id as version1_id,
  v1.version as version1_number,
  v1.created_at as version1_date,
  v2.id as version2_id,
  v2.version as version2_number,
  v2.created_at as version2_date,
  LENGTH(v2.content) - LENGTH(v1.content) as content_diff_chars,
  EXTRACT(EPOCH FROM (v2.created_at - v1.created_at))::INTEGER as time_diff_seconds
FROM notebook_versions v1
JOIN notebook_versions v2
  ON v1.notebook_id = v2.notebook_id
  AND v1.version = v2.version - 1
ORDER BY v1.notebook_id, v1.version;

-- 添加索引优化性能
CREATE INDEX IF NOT EXISTS idx_notebook_versions_notebook_id_created_at
ON notebook_versions(notebook_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notebook_versions_notebook_id_version
ON notebook_versions(notebook_id, version DESC);

-- 创建版本统计视图
CREATE OR REPLACE VIEW notebook_version_stats AS
SELECT
  n.id as notebook_id,
  n.title as notebook_title,
  COUNT(nv.id) as total_versions,
  MAX(nv.version) as latest_version,
  MIN(nv.created_at) as first_version_date,
  MAX(nv.created_at) as last_version_date,
  ROUND(AVG(LENGTH(nv.content))) as avg_content_length,
  SUM(LENGTH(nv.content)) as total_storage_bytes
FROM notebooks n
LEFT JOIN notebook_versions nv ON n.id = nv.notebook_id
GROUP BY n.id, n.title;

-- 添加注释说明
COMMENT ON TABLE notebook_version_config IS '记事本版本控制配置表';
COMMENT ON COLUMN notebook_version_config.min_interval_seconds IS '最小保存间隔（秒），避免频繁保存';
COMMENT ON COLUMN notebook_version_config.max_versions_per_notebook IS '每个记事本最多保存的版本数';
COMMENT ON COLUMN notebook_version_config.auto_cleanup_enabled IS '是否启用自动清理旧版本';
COMMENT ON COLUMN notebook_version_config.cleanup_keep_days IS '保留最近N天的版本';

COMMENT ON FUNCTION smart_save_notebook_version() IS '智能保存记事本版本，避免频繁创建版本';
COMMENT ON FUNCTION cleanup_old_notebook_versions() IS '清理旧版本，保持数据库整洁';
COMMENT ON VIEW notebook_version_comparison IS '版本比较视图，方便查看版本间差异';
COMMENT ON VIEW notebook_version_stats IS '版本统计视图，了解版本使用情况';

-- 测试查询
-- 查看版本保存配置
SELECT * FROM notebook_version_config;

-- 查看版本统计
-- SELECT * FROM notebook_version_stats;

-- 手动执行清理（可选）
-- SELECT cleanup_old_notebook_versions();