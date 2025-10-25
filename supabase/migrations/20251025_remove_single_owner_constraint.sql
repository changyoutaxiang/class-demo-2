-- ============================================================================
-- 移除单一 owner 约束
-- 创建时间: 2025-10-25
-- 原因: 该约束导致负责人变更时的复杂问题，且实际业务场景可能需要多负责人
-- ============================================================================

-- 1. 删除 validate_single_owner 触发器
DROP TRIGGER IF EXISTS validate_single_owner ON project_members;

-- 2. 删除 check_single_project_owner 函数
DROP FUNCTION IF EXISTS check_single_project_owner() CASCADE;

-- 3. 删除 auto_set_project_owner 触发器（可选，如果不需要自动设置 owner）
-- DROP TRIGGER IF EXISTS auto_set_project_owner ON projects;
-- DROP FUNCTION IF EXISTS ensure_project_has_owner() CASCADE;

-- 说明
COMMENT ON TABLE project_members IS '项目成员表 - 允许多个 owner 角色';

-- 验证结果
DO $$
BEGIN
  RAISE NOTICE '✅ 单一 owner 约束已移除';
  RAISE NOTICE '✅ 现在允许项目有多个 owner';
  RAISE NOTICE '💡 提示：前端应确保至少有一个 owner，但可以有多个';
END $$;
