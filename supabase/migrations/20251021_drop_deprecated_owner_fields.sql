-- =====================================================
-- 阶段三：清理废弃字段
-- 功能：删除 projects.owner 和 tasks.owner 字段
-- 日期：2025-10-21
-- =====================================================

-- ⚠️ 重要提示：
-- 1. 执行此脚本前，请确保：
--    - 已执行数据迁移脚本
--    - 已验证前端代码不再使用 owner 字段
--    - 已在线上环境充分测试
-- 2. 此操作不可逆！删除的字段无法恢复
-- 3. 建议先备份数据库

-- ===========================================
-- 第一部分：删除前的最后验证
-- ===========================================

DO $$
DECLARE
  v_tasks_with_owner INT;
  v_projects_with_owner INT;
  v_tasks_without_assigned_to INT;
  v_projects_without_members INT;
BEGIN
  RAISE NOTICE '=== 开始删除前验证 ===';

  -- 1. 检查 tasks 表中还有多少记录使用 owner 字段
  SELECT COUNT(*) INTO v_tasks_with_owner
  FROM tasks
  WHERE owner IS NOT NULL AND owner != '';

  RAISE NOTICE '任务表中还有 owner 值的记录数: %', v_tasks_with_owner;

  -- 2. 检查 projects 表中还有多少记录使用 owner 字段
  SELECT COUNT(*) INTO v_projects_with_owner
  FROM projects
  WHERE owner IS NOT NULL AND owner != '';

  RAISE NOTICE '项目表中还有 owner 值的记录数: %', v_projects_with_owner;

  -- 3. 检查迁移完整性：是否有任务没有 assigned_to
  SELECT COUNT(*) INTO v_tasks_without_assigned_to
  FROM tasks
  WHERE assigned_to IS NULL
    AND owner IS NOT NULL
    AND owner != '';

  IF v_tasks_without_assigned_to > 0 THEN
    RAISE WARNING '发现 % 个任务有 owner 但没有 assigned_to，可能迁移不完整！', v_tasks_without_assigned_to;
  END IF;

  -- 4. 检查迁移完整性：是否有项目没有成员
  SELECT COUNT(*) INTO v_projects_without_members
  FROM projects p
  WHERE NOT EXISTS (
    SELECT 1 FROM project_members pm
    WHERE pm.project_id = p.id AND pm.role = 'owner'
  );

  IF v_projects_without_members > 0 THEN
    RAISE WARNING '发现 % 个项目没有 owner 成员，可能迁移不完整！', v_projects_without_members;
  END IF;

  RAISE NOTICE '=== 验证完成 ===';
END $$;

-- ===========================================
-- 第二部分：删除依赖视图
-- ===========================================

DO $$
BEGIN
  -- 1. 删除依赖 tasks.owner 的视图
  DROP VIEW IF EXISTS tasks_with_creator CASCADE;
  DROP VIEW IF EXISTS v_resource_workload CASCADE;

  -- 2. 删除依赖 projects.owner 的视图
  DROP VIEW IF EXISTS projects_with_creator CASCADE;

  RAISE NOTICE '✅ 已删除依赖视图: tasks_with_creator, v_resource_workload, projects_with_creator';
END $$;

-- ===========================================
-- 第三部分：删除 tasks.owner 字段
-- ===========================================

-- 1. 删除 tasks 表的 owner 字段
DO $$
BEGIN
  -- 检查字段是否存在
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'tasks'
      AND column_name = 'owner'
  ) THEN
    -- 删除字段
    ALTER TABLE tasks DROP COLUMN owner;
    RAISE NOTICE '✅ 已删除 tasks.owner 字段';
  ELSE
    RAISE NOTICE 'ℹ️  tasks.owner 字段不存在，跳过';
  END IF;
END $$;

-- ===========================================
-- 第四部分：删除 projects.owner 字段
-- ===========================================

-- 1. 删除 projects 表的 owner 字段
DO $$
BEGIN
  -- 检查字段是否存在
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'projects'
      AND column_name = 'owner'
  ) THEN
    -- 删除字段
    ALTER TABLE projects DROP COLUMN owner;
    RAISE NOTICE '✅ 已删除 projects.owner 字段';
  ELSE
    RAISE NOTICE 'ℹ️  projects.owner 字段不存在，跳过';
  END IF;
END $$;

-- ===========================================
-- 第五部分：删除 subtasks.owner 字段（如果存在）
-- ===========================================

-- 1. 删除 subtasks 表的 owner 字段
DO $$
BEGIN
  -- 检查字段是否存在
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'subtasks'
      AND column_name = 'owner'
  ) THEN
    -- 删除字段
    ALTER TABLE subtasks DROP COLUMN owner;
    RAISE NOTICE '✅ 已删除 subtasks.owner 字段';
  ELSE
    RAISE NOTICE 'ℹ️  subtasks.owner 字段不存在，跳过';
  END IF;
END $$;

-- ===========================================
-- 第六部分：删除后的验证
-- ===========================================

DO $$
DECLARE
  v_tasks_owner_exists BOOLEAN;
  v_projects_owner_exists BOOLEAN;
  v_subtasks_owner_exists BOOLEAN;
BEGIN
  RAISE NOTICE '=== 删除后验证 ===';

  -- 检查 tasks.owner 是否还存在
  SELECT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'tasks'
      AND column_name = 'owner'
  ) INTO v_tasks_owner_exists;

  IF v_tasks_owner_exists THEN
    RAISE WARNING '❌ tasks.owner 字段仍然存在！';
  ELSE
    RAISE NOTICE '✅ tasks.owner 字段已成功删除';
  END IF;

  -- 检查 projects.owner 是否还存在
  SELECT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'projects'
      AND column_name = 'owner'
  ) INTO v_projects_owner_exists;

  IF v_projects_owner_exists THEN
    RAISE WARNING '❌ projects.owner 字段仍然存在！';
  ELSE
    RAISE NOTICE '✅ projects.owner 字段已成功删除';
  END IF;

  -- 检查 subtasks.owner 是否还存在
  SELECT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'subtasks'
      AND column_name = 'owner'
  ) INTO v_subtasks_owner_exists;

  IF v_subtasks_owner_exists THEN
    RAISE WARNING '❌ subtasks.owner 字段仍然存在！';
  ELSE
    RAISE NOTICE '✅ subtasks.owner 字段已成功删除';
  END IF;

  RAISE NOTICE '=== 验证完成 ===';
  RAISE NOTICE '';
  RAISE NOTICE '🎉 废弃字段删除完成！用户关系系统迁移已全部完成！';
END $$;

-- ===========================================
-- 第七部分：说明文档
-- ===========================================

-- 记录迁移历史
COMMENT ON TABLE tasks IS '任务表 - owner 字段已于 2025-10-21 删除，现使用 assigned_to (UUID) 字段';
COMMENT ON TABLE projects IS '项目表 - owner 字段已于 2025-10-21 删除，现使用 project_members 表管理权限';
COMMENT ON TABLE subtasks IS '子任务表 - owner 字段已于 2025-10-21 删除，现使用 assigned_to (UUID) 字段';
