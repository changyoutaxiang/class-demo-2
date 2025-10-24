-- =====================================================
-- 填充历史项目的 created_by 字段
-- =====================================================
-- 创建日期: 2025-10-25
-- 目的: 确保所有项目都有正确的 created_by 值
-- 问题: 部分历史项目的 created_by 字段为 NULL
-- 解决: 使用 user_id 字段填充 created_by
-- =====================================================

-- 显示修复前的状态
DO $$
DECLARE
    null_count INTEGER;
    total_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO null_count
    FROM projects
    WHERE created_by IS NULL;

    SELECT COUNT(*) INTO total_count
    FROM projects;

    RAISE NOTICE '📊 修复前统计:';
    RAISE NOTICE '  - 项目总数: %', total_count;
    RAISE NOTICE '  - created_by 为 NULL 的项目数: %', null_count;
END $$;

-- =====================================================
-- 执行数据填充
-- =====================================================

-- 对于 created_by 为 NULL 的项目，使用 user_id 填充
UPDATE projects
SET created_by = user_id
WHERE created_by IS NULL
  AND user_id IS NOT NULL;

-- =====================================================
-- 验证修复结果
-- =====================================================
DO $$
DECLARE
    null_count INTEGER;
    total_count INTEGER;
    fixed_count INTEGER;
    r RECORD;  -- 声明记录类型变量
BEGIN
    SELECT COUNT(*) INTO null_count
    FROM projects
    WHERE created_by IS NULL;

    SELECT COUNT(*) INTO total_count
    FROM projects;

    fixed_count := total_count - null_count;

    RAISE NOTICE '';
    RAISE NOTICE '📊 修复后统计:';
    RAISE NOTICE '  - 项目总数: %', total_count;
    RAISE NOTICE '  - 已修复的项目数: %', fixed_count;
    RAISE NOTICE '  - created_by 仍为 NULL 的项目数: %', null_count;

    IF null_count = 0 THEN
        RAISE NOTICE '✅ 所有项目的 created_by 字段都已填充！';
    ELSIF null_count > 0 THEN
        RAISE WARNING '⚠️  仍有 % 个项目的 created_by 字段为 NULL', null_count;
        RAISE WARNING '提示: 这些项目可能是 user_id 也为 NULL 的孤儿数据，需要手动处理';

        -- 显示有问题的项目
        RAISE NOTICE '有问题的项目列表:';
        FOR r IN
            SELECT id, name, user_id, created_at
            FROM projects
            WHERE created_by IS NULL
            LIMIT 10
        LOOP
            RAISE NOTICE '  - ID: %, 名称: %, user_id: %, 创建时间: %',
                r.id, r.name, COALESCE(r.user_id::text, 'NULL'), r.created_at;
        END LOOP;
    END IF;
END $$;
