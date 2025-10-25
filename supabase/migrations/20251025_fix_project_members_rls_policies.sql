-- ============================================================================
-- 修复 project_members 表的 RLS 策略
-- 问题：只允许 project_members 中的 owner/admin 操作，
--       但不允许 projects.created_by 或 projects.owner_id 操作
-- 解决：扩展策略，允许项目创建者和负责人进行所有操作
-- ============================================================================

-- 1. 删除旧的策略
DROP POLICY IF EXISTS "project_owner_admin_insert_members" ON project_members;
DROP POLICY IF EXISTS "project_owner_admin_update_members" ON project_members;
DROP POLICY IF EXISTS "project_owner_admin_delete_members" ON project_members;

-- 2. 创建新的 INSERT 策略
CREATE POLICY "project_admin_or_creator_insert_members"
  ON project_members FOR INSERT
  TO authenticated
  WITH CHECK (
    -- 条件1: 是项目成员中的 owner 或 admin
    EXISTS (
      SELECT 1 FROM project_members pm
      WHERE pm.project_id = project_members.project_id
        AND pm.user_id IN (
          SELECT id FROM users WHERE auth_user_id = auth.uid() OR id::text = auth.uid()::text
        )
        AND pm.role IN ('owner', 'admin')
    )
    OR
    -- 条件2: 是项目创建者
    EXISTS (
      SELECT 1 FROM projects p
      WHERE p.id = project_members.project_id
        AND p.created_by = auth.uid()
    )
    OR
    -- 条件3: 是项目负责人（projects.owner_id）
    EXISTS (
      SELECT 1 FROM projects p
      WHERE p.id = project_members.project_id
        AND p.owner_id IN (
          SELECT id FROM users WHERE auth_user_id = auth.uid() OR id::text = auth.uid()::text
        )
    )
  );

-- 3. 创建新的 UPDATE 策略
CREATE POLICY "project_admin_or_creator_update_members"
  ON project_members FOR UPDATE
  TO authenticated
  USING (
    -- 条件1: 是项目成员中的 owner 或 admin
    EXISTS (
      SELECT 1 FROM project_members pm
      WHERE pm.project_id = project_members.project_id
        AND pm.user_id IN (
          SELECT id FROM users WHERE auth_user_id = auth.uid() OR id::text = auth.uid()::text
        )
        AND pm.role IN ('owner', 'admin')
    )
    OR
    -- 条件2: 是项目创建者
    EXISTS (
      SELECT 1 FROM projects p
      WHERE p.id = project_members.project_id
        AND p.created_by = auth.uid()
    )
    OR
    -- 条件3: 是项目负责人（projects.owner_id）
    EXISTS (
      SELECT 1 FROM projects p
      WHERE p.id = project_members.project_id
        AND p.owner_id IN (
          SELECT id FROM users WHERE auth_user_id = auth.uid() OR id::text = auth.uid()::text
        )
    )
  );

-- 4. 创建新的 DELETE 策略
CREATE POLICY "project_admin_or_creator_delete_members"
  ON project_members FOR DELETE
  TO authenticated
  USING (
    -- 不能删除 owner（保持业务规则）
    project_members.role != 'owner'
    AND (
      -- 条件1: 是项目成员中的 owner 或 admin
      EXISTS (
        SELECT 1 FROM project_members pm
        WHERE pm.project_id = project_members.project_id
          AND pm.user_id IN (
            SELECT id FROM users WHERE auth_user_id = auth.uid() OR id::text = auth.uid()::text
          )
          AND pm.role IN ('owner', 'admin')
      )
      OR
      -- 条件2: 是项目创建者
      EXISTS (
        SELECT 1 FROM projects p
        WHERE p.id = project_members.project_id
          AND p.created_by = auth.uid()
      )
      OR
      -- 条件3: 是项目负责人（projects.owner_id）
      EXISTS (
        SELECT 1 FROM projects p
        WHERE p.id = project_members.project_id
          AND p.owner_id IN (
            SELECT id FROM users WHERE auth_user_id = auth.uid() OR id::text = auth.uid()::text
          )
      )
    )
  );

-- 5. 添加注释
COMMENT ON POLICY "project_admin_or_creator_insert_members" ON project_members IS
  '允许项目管理员、创建者、负责人添加成员';
COMMENT ON POLICY "project_admin_or_creator_update_members" ON project_members IS
  '允许项目管理员、创建者、负责人更新成员';
COMMENT ON POLICY "project_admin_or_creator_delete_members" ON project_members IS
  '允许项目管理员、创建者、负责人删除成员（但不能删除 owner）';

-- 6. 验证结果
DO $$
BEGIN
  RAISE NOTICE '✅ project_members RLS 策略已更新';
  RAISE NOTICE '✅ 现在允许以下用户管理成员：';
  RAISE NOTICE '  1. 项目成员中的 owner/admin';
  RAISE NOTICE '  2. 项目创建者 (projects.created_by)';
  RAISE NOTICE '  3. 项目负责人 (projects.owner_id)';
END $$;
