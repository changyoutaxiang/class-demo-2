-- ============================================================================
-- 人员协作系统 - 创建用户和项目成员表
-- 创建时间: 2025-10-05
-- ============================================================================

-- 表1: users（用户表）
-- 注意：这是扩展的用户资料表，基础认证使用auth.users
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE, -- 关联到auth.users（可选）
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  avatar TEXT,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'manager', 'member', 'viewer')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'on_leave')),
  department TEXT,
  position TEXT,
  skills JSONB DEFAULT '[]'::jsonb, -- 存储技能数组
  hourly_rate NUMERIC(10, 2), -- 小时费率
  max_weekly_hours INTEGER DEFAULT 40, -- 每周最大工作小时数
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 表2: project_members（项目成员表）
CREATE TABLE IF NOT EXISTS project_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  allocated_hours NUMERIC(10, 2) DEFAULT 0, -- 在该项目中分配的工时
  actual_hours NUMERIC(10, 2) DEFAULT 0, -- 实际工时
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(project_id, user_id) -- 确保一个用户在一个项目中只能有一个角色
);

-- 添加数据验证约束
-- users表约束
ALTER TABLE users ADD CONSTRAINT email_format_check
  CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$');

ALTER TABLE users ADD CONSTRAINT hourly_rate_check
  CHECK (hourly_rate IS NULL OR hourly_rate >= 0);

ALTER TABLE users ADD CONSTRAINT max_weekly_hours_check
  CHECK (max_weekly_hours > 0 AND max_weekly_hours <= 168);

-- project_members表约束
ALTER TABLE project_members ADD CONSTRAINT hours_check
  CHECK (allocated_hours >= 0 AND actual_hours >= 0);

-- 创建索引以提高查询性能
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);
CREATE INDEX IF NOT EXISTS idx_users_department ON users(department);
CREATE INDEX IF NOT EXISTS idx_users_skills_gin ON users USING GIN (skills);
CREATE INDEX IF NOT EXISTS idx_project_members_project_id ON project_members(project_id);
CREATE INDEX IF NOT EXISTS idx_project_members_user_id ON project_members(user_id);
CREATE INDEX IF NOT EXISTS idx_project_members_role ON project_members(role);
CREATE INDEX IF NOT EXISTS idx_project_members_project_role ON project_members(project_id, role);

-- 创建更新时间触发器
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 为users表添加触发器
DROP TRIGGER IF EXISTS update_users_updated_at ON users;
CREATE TRIGGER update_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- 为project_members表添加触发器
DROP TRIGGER IF EXISTS update_project_members_updated_at ON project_members;
CREATE TRIGGER update_project_members_updated_at
  BEFORE UPDATE ON project_members
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- 启用RLS（行级安全）
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_members ENABLE ROW LEVEL SECURITY;

-- users表的RLS策略
-- 允许用户查看活跃用户、自己的信息，管理员可查看所有用户
CREATE POLICY "view_active_users_and_self"
  ON users FOR SELECT
  TO authenticated
  USING (
    status = 'active'
    OR auth.uid() = auth_user_id
    OR id::text = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM users
      WHERE (auth_user_id = auth.uid() OR id::text = auth.uid()::text)
      AND role = 'admin'
    )
  );

-- 允许用户更新自己的信息
CREATE POLICY "users_update_self"
  ON users FOR UPDATE
  TO authenticated
  USING (auth.uid() = auth_user_id OR auth.uid()::text = id::text);

-- 允许管理员插入用户（包括首次插入的情况）
CREATE POLICY "admin_insert_users"
  ON users FOR INSERT
  TO authenticated
  WITH CHECK (
    -- 允许第一个用户插入（表为空时）
    NOT EXISTS (SELECT 1 FROM users LIMIT 1)
    OR EXISTS (
      SELECT 1 FROM users
      WHERE (auth_user_id = auth.uid() OR id::text = auth.uid()::text)
      AND role = 'admin'
    )
  );

-- 允许管理员更新用户信息
CREATE POLICY "admin_update_users"
  ON users FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE (auth_user_id = auth.uid() OR id::text = auth.uid()::text)
      AND role = 'admin'
    )
  );

-- 允许管理员删除用户
CREATE POLICY "admin_delete_users"
  ON users FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE (auth_user_id = auth.uid() OR id::text = auth.uid()::text)
      AND role = 'admin'
    )
  );

-- project_members表的RLS策略
-- 允许项目成员查看项目的所有成员
CREATE POLICY "project_members_view_list"
  ON project_members FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM project_members pm
      WHERE pm.project_id = project_members.project_id
      AND pm.user_id IN (
        SELECT id FROM users WHERE auth_user_id = auth.uid() OR id::text = auth.uid()::text
      )
    )
  );

-- 允许项目所有者和管理员添加成员
CREATE POLICY "project_owner_admin_insert_members"
  ON project_members FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM project_members pm
      WHERE pm.project_id = project_members.project_id
      AND pm.user_id IN (
        SELECT id FROM users WHERE auth_user_id = auth.uid() OR id::text = auth.uid()::text
      )
      AND pm.role IN ('owner', 'admin')
    )
  );

-- 允许项目所有者和管理员更新成员信息
CREATE POLICY "project_owner_admin_update_members"
  ON project_members FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM project_members pm
      WHERE pm.project_id = project_members.project_id
      AND pm.user_id IN (
        SELECT id FROM users WHERE auth_user_id = auth.uid() OR id::text = auth.uid()::text
      )
      AND pm.role IN ('owner', 'admin')
    )
  );

-- 允许项目所有者和管理员移除成员（但不能移除owner）
CREATE POLICY "project_owner_admin_delete_members"
  ON project_members FOR DELETE
  TO authenticated
  USING (
    project_members.role != 'owner' -- 不能删除owner
    AND EXISTS (
      SELECT 1 FROM project_members pm
      WHERE pm.project_id = project_members.project_id
      AND pm.user_id IN (
        SELECT id FROM users WHERE auth_user_id = auth.uid() OR id::text = auth.uid()::text
      )
      AND pm.role IN ('owner', 'admin')
    )
  );

-- 创建完成提示
SELECT '✅ 用户和项目成员表创建完成' AS status;
