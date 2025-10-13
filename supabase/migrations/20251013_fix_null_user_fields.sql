-- ========================================
-- 修复项目表和任务表的 NULL 用户字段
-- 创建日期: 2025-10-13
-- 目的：确保所有项目和任务都有有效的 user_id 和 created_by
-- ========================================

-- 说明：
-- 1. 旧数据可能没有 user_id 和 created_by 字段
-- 2. 这会导致权限验证失败（403 错误）
-- 3. 此脚本将 NULL 值设置为第一个找到的有效用户 ID

DO $$
DECLARE
    first_user_id UUID;
    updated_projects_count INT;
    updated_tasks_count INT;
BEGIN
    -- 获取第一个有效用户 ID
    SELECT id INTO first_user_id
    FROM auth.users
    ORDER BY created_at ASC
    LIMIT 1;

    IF first_user_id IS NULL THEN
        RAISE NOTICE '⚠️ 没有找到有效用户，跳过数据修复';
        RETURN;
    END IF;

    RAISE NOTICE '使用用户 ID: %', first_user_id;

    -- 修复 projects 表的 user_id
    UPDATE projects
    SET user_id = first_user_id
    WHERE user_id IS NULL;

    GET DIAGNOSTICS updated_projects_count = ROW_COUNT;
    RAISE NOTICE '✓ 已更新 % 个项目的 user_id', updated_projects_count;

    -- 修复 projects 表的 created_by
    UPDATE projects
    SET created_by = first_user_id
    WHERE created_by IS NULL;

    GET DIAGNOSTICS updated_projects_count = ROW_COUNT;
    RAISE NOTICE '✓ 已更新 % 个项目的 created_by', updated_projects_count;

    -- 修复 tasks 表的 user_id
    UPDATE tasks
    SET user_id = first_user_id
    WHERE user_id IS NULL;

    GET DIAGNOSTICS updated_tasks_count = ROW_COUNT;
    RAISE NOTICE '✓ 已更新 % 个任务的 user_id', updated_tasks_count;

    -- 修复 tasks 表的 created_by
    UPDATE tasks
    SET created_by = first_user_id
    WHERE created_by IS NULL;

    GET DIAGNOSTICS updated_tasks_count = ROW_COUNT;
    RAISE NOTICE '✓ 已更新 % 个任务的 created_by', updated_tasks_count;

    RAISE NOTICE '========================================';
    RAISE NOTICE '数据修复完成！';
    RAISE NOTICE '========================================';
END $$;

-- 验证修复结果
DO $$
DECLARE
    null_projects_count INT;
    null_tasks_count INT;
BEGIN
    -- 检查项目表
    SELECT COUNT(*) INTO null_projects_count
    FROM projects
    WHERE user_id IS NULL OR created_by IS NULL;

    IF null_projects_count > 0 THEN
        RAISE WARNING '⚠️ 仍有 % 个项目的用户字段为 NULL', null_projects_count;
    ELSE
        RAISE NOTICE '✓ 所有项目的用户字段都已设置';
    END IF;

    -- 检查任务表
    SELECT COUNT(*) INTO null_tasks_count
    FROM tasks
    WHERE user_id IS NULL OR created_by IS NULL;

    IF null_tasks_count > 0 THEN
        RAISE WARNING '⚠️ 仍有 % 个任务的用户字段为 NULL', null_tasks_count;
    ELSE
        RAISE NOTICE '✓ 所有任务的用户字段都已设置';
    END IF;
END $$;
