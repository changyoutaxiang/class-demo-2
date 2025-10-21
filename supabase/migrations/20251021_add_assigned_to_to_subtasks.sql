-- =====================================================
-- 为 subtasks 表添加 assigned_to 字段
-- 日期：2025-10-21
-- 目的：统一任务和子任务的负责人字段为 assigned_to (UUID)
-- =====================================================

-- 1. 添加 assigned_to 字段
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'subtasks'
          AND column_name = 'assigned_to'
    ) THEN
        -- 添加字段，允许 NULL
        ALTER TABLE subtasks
        ADD COLUMN assigned_to UUID REFERENCES auth.users(id) ON DELETE SET NULL;

        RAISE NOTICE '✅ 已添加 assigned_to 字段到 subtasks 表';
    ELSE
        RAISE NOTICE 'ℹ️  subtasks.assigned_to 字段已存在';
    END IF;
END $$;

-- 2. 从 user_id 迁移数据到 assigned_to（如果 user_id 有值）
DO $$
DECLARE
  v_updated_count INT;
BEGIN
  -- 将 user_id 的值复制到 assigned_to
  UPDATE subtasks
  SET assigned_to = user_id
  WHERE user_id IS NOT NULL
    AND assigned_to IS NULL;

  GET DIAGNOSTICS v_updated_count = ROW_COUNT;

  RAISE NOTICE '=== 数据迁移结果 ===';
  RAISE NOTICE '从 user_id 迁移到 assigned_to 的记录数: %', v_updated_count;
END $$;

-- 3. 创建索引以提高查询性能
CREATE INDEX IF NOT EXISTS idx_subtasks_assigned_to ON subtasks(assigned_to);

-- 4. 验证迁移结果
DO $$
DECLARE
  v_total_subtasks INT;
  v_with_assigned_to INT;
  v_with_user_id INT;
  v_mismatched INT;
BEGIN
  -- 统计总子任务数
  SELECT COUNT(*) INTO v_total_subtasks FROM subtasks;

  -- 统计有 assigned_to 的子任务数
  SELECT COUNT(*) INTO v_with_assigned_to
  FROM subtasks
  WHERE assigned_to IS NOT NULL;

  -- 统计有 user_id 的子任务数
  SELECT COUNT(*) INTO v_with_user_id
  FROM subtasks
  WHERE user_id IS NOT NULL;

  -- 检查不一致的记录数
  SELECT COUNT(*) INTO v_mismatched
  FROM subtasks
  WHERE (user_id IS NOT NULL AND assigned_to IS NULL)
     OR (user_id IS NULL AND assigned_to IS NOT NULL)
     OR (user_id IS NOT NULL AND assigned_to IS NOT NULL AND user_id != assigned_to);

  RAISE NOTICE '=== 迁移验证 ===';
  RAISE NOTICE '总子任务数: %', v_total_subtasks;
  RAISE NOTICE '有 assigned_to 的子任务数: %', v_with_assigned_to;
  RAISE NOTICE '有 user_id 的子任务数: %', v_with_user_id;
  RAISE NOTICE '不一致的记录数: %', v_mismatched;

  IF v_mismatched = 0 THEN
    RAISE NOTICE '✅ 数据迁移成功，assigned_to 与 user_id 一致！';
  ELSE
    RAISE WARNING '⚠️  发现 % 条不一致的记录，请检查！', v_mismatched;
  END IF;
END $$;

-- 5. 说明
COMMENT ON COLUMN subtasks.assigned_to IS
  '子任务负责人 UUID，关联 auth.users.id，必须是项目成员（通过父任务获取项目）';

-- 6. 注意事项
-- - assigned_to 是新的标准字段，推荐使用
-- - user_id 字段保留用于向后兼容，但前端应优先使用 assigned_to
-- - 约束脚本会验证 assigned_to 必须是项目成员
