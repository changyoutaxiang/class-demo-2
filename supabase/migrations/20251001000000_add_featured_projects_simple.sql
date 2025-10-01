-- ============================================================================
-- 添加重点项目功能（简化版，直接执行）
-- 创建日期: 2025-10-01
-- 功能: 支持标记最多3个重点项目在仪表盘展示
-- ============================================================================

-- 1. 添加 is_featured 字段到 projects 表（如果不存在）
ALTER TABLE projects ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT false NOT NULL;

-- 2. 创建索引以优化重点项目查询（如果不存在）
CREATE INDEX IF NOT EXISTS idx_projects_is_featured ON projects(is_featured) WHERE is_featured = true;

-- 3. 添加注释说明
COMMENT ON COLUMN projects.is_featured IS '是否为重点项目（最多3个）';

-- 4. 查看结果
SELECT
    column_name,
    data_type,
    column_default,
    is_nullable
FROM information_schema.columns
WHERE table_name = 'projects'
AND column_name = 'is_featured';
