-- =====================================================
-- 阶段三：添加数据库约束
-- 功能：每个项目必须有且仅有一个 owner
-- 日期：2025-10-21
-- =====================================================

-- 1. 创建验证函数：确保项目有且仅有一个 owner
CREATE OR REPLACE FUNCTION check_single_project_owner()
RETURNS TRIGGER AS $$
DECLARE
  v_owner_count INT;
BEGIN
  -- 插入或更新操作
  IF TG_OP = 'INSERT' OR TG_OP = 'UPDATE' THEN
    -- 如果设置为 owner 角色，检查是否已有其他 owner
    IF NEW.role = 'owner' THEN
      SELECT COUNT(*) INTO v_owner_count
      FROM project_members
      WHERE project_id = NEW.project_id
        AND role = 'owner'
        AND id != COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::UUID);

      IF v_owner_count > 0 THEN
        RAISE EXCEPTION '项目已有 owner，每个项目只能有一个 owner。项目 ID: %', NEW.project_id;
      END IF;
    END IF;

    RETURN NEW;
  END IF;

  -- 删除操作
  IF TG_OP = 'DELETE' THEN
    -- 如果删除的是 owner，检查是否还有其他成员
    IF OLD.role = 'owner' THEN
      SELECT COUNT(*) INTO v_owner_count
      FROM project_members
      WHERE project_id = OLD.project_id
        AND id != OLD.id;

      -- 如果还有其他成员，不允许删除唯一的 owner
      IF v_owner_count > 0 THEN
        RAISE EXCEPTION '不能删除项目的唯一 owner，请先指定新的 owner。项目 ID: %', OLD.project_id;
      END IF;
    END IF;

    RETURN OLD;
  END IF;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- 2. 创建触发器：在插入、更新、删除时验证
DROP TRIGGER IF EXISTS validate_single_owner ON project_members;
CREATE TRIGGER validate_single_owner
  BEFORE INSERT OR UPDATE OR DELETE
  ON project_members
  FOR EACH ROW
  EXECUTE FUNCTION check_single_project_owner();

-- 3. 创建辅助函数：自动将第一个成员设为 owner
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
        INSERT INTO project_members (project_id, user_id, role, created_by)
        VALUES (NEW.id, NEW.created_by, 'owner', NEW.created_by)
        ON CONFLICT (project_id, user_id) DO UPDATE
        SET role = 'owner';

        RAISE NOTICE '自动将项目创建者设为 owner。项目 ID: %, 用户 ID: %', NEW.id, NEW.created_by;
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 4. 创建触发器：项目创建时自动设置 owner
DROP TRIGGER IF EXISTS auto_set_project_owner ON projects;
CREATE TRIGGER auto_set_project_owner
  AFTER INSERT ON projects
  FOR EACH ROW
  EXECUTE FUNCTION ensure_project_has_owner();

-- 5. 验证当前数据完整性
DO $$
DECLARE
  v_project_record RECORD;
  v_total_projects INT;
  v_projects_without_owner INT := 0;
  v_projects_with_multiple_owners INT := 0;
  v_owner_count INT;
BEGIN
  -- 统计总项目数
  SELECT COUNT(*) INTO v_total_projects FROM projects;

  -- 检查每个项目的 owner 数量
  FOR v_project_record IN
    SELECT p.id, p.name,
           COUNT(pm.id) FILTER (WHERE pm.role = 'owner') as owner_count
    FROM projects p
    LEFT JOIN project_members pm ON p.id = pm.project_id AND pm.role = 'owner'
    GROUP BY p.id, p.name
  LOOP
    IF v_project_record.owner_count = 0 THEN
      v_projects_without_owner := v_projects_without_owner + 1;
      RAISE WARNING '项目没有 owner: % (ID: %)', v_project_record.name, v_project_record.id;
    ELSIF v_project_record.owner_count > 1 THEN
      v_projects_with_multiple_owners := v_projects_with_multiple_owners + 1;
      RAISE WARNING '项目有多个 owner: % (ID: %), owner 数量: %',
        v_project_record.name, v_project_record.id, v_project_record.owner_count;
    END IF;
  END LOOP;

  -- 输出验证结果
  RAISE NOTICE '=== 项目 Owner 完整性验证 ===';
  RAISE NOTICE '总项目数: %', v_total_projects;
  RAISE NOTICE '没有 owner 的项目: %', v_projects_without_owner;
  RAISE NOTICE '有多个 owner 的项目: %', v_projects_with_multiple_owners;
  RAISE NOTICE '正常项目数: %', v_total_projects - v_projects_without_owner - v_projects_with_multiple_owners;

  IF v_projects_without_owner > 0 OR v_projects_with_multiple_owners > 0 THEN
    RAISE WARNING '发现异常项目！约束已创建，但建议先修复数据。';
  ELSE
    RAISE NOTICE '✅ 所有项目都有且仅有一个 owner！';
  END IF;
END $$;

-- 6. 说明
COMMENT ON FUNCTION check_single_project_owner() IS
  '确保每个项目有且仅有一个 owner 角色';
COMMENT ON FUNCTION ensure_project_has_owner() IS
  '项目创建时自动将创建者设为 owner';
