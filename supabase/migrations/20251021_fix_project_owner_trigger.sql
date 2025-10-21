-- =====================================================
-- 修复：ensure_project_has_owner 触发器使用错误的字段
-- 问题：触发器尝试插入 created_by 字段，但 project_members 表没有此字段
-- 解决：使用 joined_at 字段代替
-- 日期：2025-10-21
-- =====================================================

-- 重新创建触发器函数（修复 created_by 字段）
CREATE OR REPLACE FUNCTION ensure_project_has_owner()
RETURNS TRIGGER AS $$
DECLARE
  v_owner_count INT;
  v_creator_id UUID;
BEGIN
  -- 只在项目创建时执行
  IF TG_OP = 'INSERT' THEN
    -- 检查项目是否已有 owner
    SELECT COUNT(*) INTO v_owner_count
    FROM project_members
    WHERE project_id = NEW.id AND role = 'owner';

    -- 如果没有 owner，将创建者设为 owner
    IF v_owner_count = 0 THEN
      -- 尝试将 created_by 设为 owner
      IF NEW.created_by IS NOT NULL THEN
        INSERT INTO project_members (project_id, user_id, role, joined_at)
        VALUES (NEW.id, NEW.created_by, 'owner', NOW())
        ON CONFLICT (project_id, user_id) DO UPDATE
        SET role = 'owner';

        RAISE NOTICE '自动将项目创建者设为 owner。项目 ID: %, 用户 ID: %', NEW.id, NEW.created_by;
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 说明
COMMENT ON FUNCTION ensure_project_has_owner() IS
  '项目创建时自动将创建者设为 owner（修复版：使用 joined_at 而非 created_by）';
