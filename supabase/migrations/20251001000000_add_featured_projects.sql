-- ============================================================================
-- 添加重点项目功能
-- 创建日期: 2025-10-01
-- 功能: 支持标记最多3个重点项目在仪表盘展示
-- ============================================================================

-- 1. 添加 is_featured 字段到 projects 表
DO $$
BEGIN
    -- 检查字段是否已存在
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'projects' AND column_name = 'is_featured'
    ) THEN
        -- 添加字段，默认值为 false
        ALTER TABLE projects ADD COLUMN is_featured BOOLEAN DEFAULT false NOT NULL;
        RAISE NOTICE '✓ 已添加 is_featured 字段到 projects 表';
    ELSE
        RAISE NOTICE '- is_featured 字段已存在，跳过添加';
    END IF;
END $$;

-- 2. 创建索引以优化重点项目查询
DO $$
BEGIN
    -- 检查索引是否已存在
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes
        WHERE tablename = 'projects' AND indexname = 'idx_projects_is_featured'
    ) THEN
        -- 创建部分索引，仅索引 is_featured = true 的记录
        CREATE INDEX idx_projects_is_featured ON projects(is_featured)
        WHERE is_featured = true;
        RAISE NOTICE '✓ 已创建 idx_projects_is_featured 索引';
    ELSE
        RAISE NOTICE '- idx_projects_is_featured 索引已存在，跳过创建';
    END IF;
END $$;

-- 3. 添加注释说明
COMMENT ON COLUMN projects.is_featured IS '是否为重点项目（最多3个）';

-- 4. 验证更改
DO $$
DECLARE
    has_field BOOLEAN;
    has_index BOOLEAN;
BEGIN
    -- 检查字段
    SELECT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'projects' AND column_name = 'is_featured'
    ) INTO has_field;

    -- 检查索引
    SELECT EXISTS (
        SELECT 1 FROM pg_indexes
        WHERE tablename = 'projects' AND indexname = 'idx_projects_is_featured'
    ) INTO has_index;

    -- 输出结果
    RAISE NOTICE '========================================';
    RAISE NOTICE '验证结果：';
    RAISE NOTICE '- is_featured 字段: %', CASE WHEN has_field THEN '✓ 存在' ELSE '✗ 不存在' END;
    RAISE NOTICE '- 索引: %', CASE WHEN has_index THEN '✓ 存在' ELSE '✗ 不存在' END;
    RAISE NOTICE '========================================';
    RAISE NOTICE '✅ 重点项目功能数据库迁移完成！';
    RAISE NOTICE '';
    RAISE NOTICE '下一步：';
    RAISE NOTICE '1. 在项目列表页面添加闪电图标，点击可标记/取消重点项目';
    RAISE NOTICE '2. 最多只能标记3个重点项目';
    RAISE NOTICE '3. 在仪表盘顶部展示重点项目';
END $$;
