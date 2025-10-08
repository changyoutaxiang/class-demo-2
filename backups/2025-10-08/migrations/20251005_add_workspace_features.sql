-- Migration: 添加工作台功能所需的字段
-- Date: 2025-10-05
-- Description: 为 projects, notebooks, tasks 表添加 is_featured 和 manual_urgency 字段

-- =====================================================
-- 1. projects 表：添加 is_featured 字段
-- =====================================================
-- 用途：标记重点项目，在工作台首页显示（最多6个）
ALTER TABLE projects
ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT false NOT NULL;

-- 添加索引以优化查询性能
CREATE INDEX IF NOT EXISTS idx_projects_is_featured
ON projects(is_featured)
WHERE is_featured = true;

-- 添加注释
COMMENT ON COLUMN projects.is_featured IS '标记为重点项目，在工作台显示';

-- =====================================================
-- 2. notebooks 表：添加 is_featured 字段
-- =====================================================
-- 用途：标记重点文档，在工作台首页显示（最多6个）
ALTER TABLE notebooks
ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT false NOT NULL;

-- 添加索引以优化查询性能
CREATE INDEX IF NOT EXISTS idx_notebooks_is_featured
ON notebooks(is_featured)
WHERE is_featured = true;

-- 添加注释
COMMENT ON COLUMN notebooks.is_featured IS '标记为重点文档，在工作台显示';

-- =====================================================
-- 3. tasks 表：添加 manual_urgency 字段
-- =====================================================
-- 用途：手动设置任务紧急性，用于艾森豪威尔矩阵分配
-- NULL：自动判断（根据截止日期）
-- true：手动标记为紧急
-- false：手动标记为不紧急
ALTER TABLE tasks
ADD COLUMN IF NOT EXISTS manual_urgency BOOLEAN DEFAULT NULL;

-- 添加注释
COMMENT ON COLUMN tasks.manual_urgency IS '手动设置的紧急性标记，用于任务矩阵。NULL=自动判断';

-- =====================================================
-- 4. 数据迁移：为测试数据添加一些重点标记
-- =====================================================
-- 注意：这部分是可选的，仅用于测试环境
-- 生产环境可以注释掉，让用户自己标记重点项目

-- 将最近更新的3个进行中的项目标记为重点项目
UPDATE projects
SET is_featured = true
WHERE status = 'active'
  AND id IN (
    SELECT id
    FROM projects
    WHERE status = 'active'
    ORDER BY updated_at DESC
    LIMIT 3
  );

-- 将最近更新的3个笔记本标记为重点文档
UPDATE notebooks
SET is_featured = true
WHERE id IN (
    SELECT id
    FROM notebooks
    ORDER BY updated_at DESC
    LIMIT 3
  );

-- =====================================================
-- 5. RLS 策略检查
-- =====================================================
-- 确保现有的 RLS 策略能覆盖新字段
-- 如果有单独的字段级策略，需要确保 is_featured 和 manual_urgency 可访问

-- 检查 projects 表的策略（示例）
-- SELECT * FROM pg_policies WHERE tablename = 'projects';

-- 如果需要，可以添加特定的策略
-- 通常现有的行级策略已经足够，因为这些字段只是普通的布尔列

-- =====================================================
-- 验证 SQL
-- =====================================================
-- 运行以下查询验证 migration 是否成功：

-- 1. 检查字段是否存在
-- SELECT column_name, data_type, is_nullable, column_default
-- FROM information_schema.columns
-- WHERE table_name IN ('projects', 'notebooks', 'tasks')
--   AND column_name IN ('is_featured', 'manual_urgency');

-- 2. 检查索引是否创建
-- SELECT indexname, indexdef
-- FROM pg_indexes
-- WHERE tablename IN ('projects', 'notebooks')
--   AND indexname LIKE '%featured%';

-- 3. 测试查询
-- SELECT id, name, is_featured FROM projects WHERE is_featured = true LIMIT 5;
-- SELECT id, title, is_featured FROM notebooks WHERE is_featured = true LIMIT 5;
