-- ==================================================
-- 添加 OKR 字段到 projects 表
-- ==================================================
-- 创建日期: 2025-10-14
-- 目的: 为项目表添加 OKR (Objectives and Key Results) 支持
--       - okr_objective: 目标 (文本)
--       - okr_key_results: 关键结果列表 (JSONB)
-- ==================================================

-- 检查并添加 okr_objective 字段
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'projects' AND column_name = 'okr_objective'
    ) THEN
        ALTER TABLE projects ADD COLUMN okr_objective TEXT;
        RAISE NOTICE '✅ Added okr_objective column to projects table';
    ELSE
        RAISE NOTICE 'ℹ️  okr_objective column already exists';
    END IF;
END $$;

-- 检查并添加 okr_key_results 字段（JSONB 类型）
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'projects' AND column_name = 'okr_key_results'
    ) THEN
        -- 添加 JSONB 字段，默认为空数组
        ALTER TABLE projects ADD COLUMN okr_key_results JSONB DEFAULT '[]'::jsonb;

        -- 为现有数据设置默认空数组
        UPDATE projects SET okr_key_results = '[]'::jsonb WHERE okr_key_results IS NULL;

        -- 添加索引以提升 JSONB 查询性能
        CREATE INDEX idx_projects_okr_key_results ON projects USING GIN (okr_key_results);

        RAISE NOTICE '✅ Added okr_key_results column to projects table with GIN index';
    ELSE
        RAISE NOTICE 'ℹ️  okr_key_results column already exists';
    END IF;
END $$;

-- ==================================================
-- JSONB 数据结构示例
-- ==================================================
/*
okr_key_results 字段存储的数据结构：

[
  {
    "id": "kr-uuid-1",
    "title": "完成核心功能开发",
    "metric": "功能数",
    "current": 5,
    "target": 10,
    "isAchieved": false
  },
  {
    "id": "kr-uuid-2",
    "title": "用户反馈响应时间<24小时",
    "metric": "小时",
    "current": 18,
    "target": 24,
    "isAchieved": true
  }
]

字段说明：
- id: 关键结果的唯一标识符（必需）
- title: 关键结果描述（必需）
- metric: 衡量指标名称（可选）
- current: 当前值（可选）
- target: 目标值（可选）
- isAchieved: 是否已达成（必需，布尔值）
*/

-- ==================================================
-- 添加 JSONB 验证约束（可选，但推荐）
-- ==================================================
DO $$
BEGIN
    -- 确保 okr_key_results 是一个数组
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'check_okr_key_results_is_array'
    ) THEN
        ALTER TABLE projects
        ADD CONSTRAINT check_okr_key_results_is_array
        CHECK (jsonb_typeof(okr_key_results) = 'array');

        RAISE NOTICE '✅ Added JSONB array validation constraint';
    ELSE
        RAISE NOTICE 'ℹ️  JSONB array validation constraint already exists';
    END IF;
END $$;

-- ==================================================
-- 刷新 PostgREST schema 缓存
-- ==================================================
NOTIFY pgrst, 'reload schema';

-- ==================================================
-- 验证字段已成功添加
-- ==================================================
SELECT
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_name = 'projects'
AND column_name IN ('okr_objective', 'okr_key_results')
ORDER BY column_name;
