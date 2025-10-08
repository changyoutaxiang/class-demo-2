-- ============================================================================
-- 人员协作系统 - 导入模拟用户和成员数据
-- 创建时间: 2025-10-05
-- 注意：执行前请确保已经运行了 20251005_create_users_and_members_tables.sql
-- ============================================================================

-- 清空现有数据（可选，谨慎使用）
-- TRUNCATE users CASCADE;
-- TRUNCATE project_members CASCADE;

-- 插入模拟用户数据
INSERT INTO users (id, name, email, avatar, role, status, department, position, skills, hourly_rate, max_weekly_hours, created_at, updated_at)
VALUES
  -- 用户1: 张伟 - 技术总监
  (
    '00000000-0000-0000-0000-000000000001'::uuid,
    '张伟',
    'zhangwei@example.com',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=zhangwei',
    'admin',
    'active',
    '技术部',
    '技术总监',
    '[
      {"name": "React", "level": "expert", "years_of_experience": 5},
      {"name": "TypeScript", "level": "expert", "years_of_experience": 5},
      {"name": "项目管理", "level": "advanced", "years_of_experience": 6}
    ]'::jsonb,
    200,
    40,
    '2024-01-01T00:00:00Z',
    '2024-01-01T00:00:00Z'
  ),

  -- 用户2: 李娜 - 产品经理
  (
    '00000000-0000-0000-0000-000000000002'::uuid,
    '李娜',
    'lina@example.com',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=lina',
    'manager',
    'active',
    '产品部',
    '产品经理',
    '[
      {"name": "产品设计", "level": "expert", "years_of_experience": 4},
      {"name": "用户研究", "level": "advanced", "years_of_experience": 4},
      {"name": "Figma", "level": "advanced", "years_of_experience": 3}
    ]'::jsonb,
    180,
    40,
    '2024-01-01T00:00:00Z',
    '2024-01-01T00:00:00Z'
  ),

  -- 用户3: 王强 - 前端工程师
  (
    '00000000-0000-0000-0000-000000000003'::uuid,
    '王强',
    'wangqiang@example.com',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=wangqiang',
    'member',
    'active',
    '技术部',
    '前端工程师',
    '[
      {"name": "React", "level": "advanced", "years_of_experience": 3},
      {"name": "Vue", "level": "intermediate", "years_of_experience": 2},
      {"name": "CSS", "level": "advanced", "years_of_experience": 4}
    ]'::jsonb,
    150,
    40,
    '2024-01-01T00:00:00Z',
    '2024-01-01T00:00:00Z'
  ),

  -- 用户4: 刘芳 - 后端工程师
  (
    '00000000-0000-0000-0000-000000000004'::uuid,
    '刘芳',
    'liufang@example.com',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=liufang',
    'member',
    'active',
    '技术部',
    '后端工程师',
    '[
      {"name": "Node.js", "level": "expert", "years_of_experience": 4},
      {"name": "Python", "level": "advanced", "years_of_experience": 3},
      {"name": "数据库", "level": "advanced", "years_of_experience": 4}
    ]'::jsonb,
    160,
    40,
    '2024-01-01T00:00:00Z',
    '2024-01-01T00:00:00Z'
  ),

  -- 用户5: 陈敏 - UI/UX设计师
  (
    '00000000-0000-0000-0000-000000000005'::uuid,
    '陈敏',
    'chenmin@example.com',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=chenmin',
    'member',
    'active',
    '设计部',
    'UI/UX设计师',
    '[
      {"name": "UI设计", "level": "expert", "years_of_experience": 5},
      {"name": "Figma", "level": "expert", "years_of_experience": 4},
      {"name": "用户体验", "level": "advanced", "years_of_experience": 5}
    ]'::jsonb,
    140,
    40,
    '2024-01-01T00:00:00Z',
    '2024-01-01T00:00:00Z'
  ),

  -- 用户6: 赵磊 - 全栈工程师
  (
    '00000000-0000-0000-0000-000000000006'::uuid,
    '赵磊',
    'zhaolei@example.com',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=zhaolei',
    'member',
    'active',
    '技术部',
    '全栈工程师',
    '[
      {"name": "React", "level": "advanced", "years_of_experience": 3},
      {"name": "Node.js", "level": "advanced", "years_of_experience": 3},
      {"name": "DevOps", "level": "intermediate", "years_of_experience": 2}
    ]'::jsonb,
    170,
    40,
    '2024-01-01T00:00:00Z',
    '2024-01-01T00:00:00Z'
  ),

  -- 用户7: 孙婷 - 测试工程师
  (
    '00000000-0000-0000-0000-000000000007'::uuid,
    '孙婷',
    'sunting@example.com',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=sunting',
    'member',
    'active',
    '测试部',
    '测试工程师',
    '[
      {"name": "自动化测试", "level": "advanced", "years_of_experience": 3},
      {"name": "性能测试", "level": "intermediate", "years_of_experience": 2},
      {"name": "Selenium", "level": "advanced", "years_of_experience": 3}
    ]'::jsonb,
    130,
    40,
    '2024-01-01T00:00:00Z',
    '2024-01-01T00:00:00Z'
  ),

  -- 用户8: 周杰 - 前端工程师（请假中）
  (
    '00000000-0000-0000-0000-000000000008'::uuid,
    '周杰',
    'zhoujie@example.com',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=zhoujie',
    'member',
    'on_leave',
    '技术部',
    '前端工程师',
    '[
      {"name": "React", "level": "intermediate", "years_of_experience": 2},
      {"name": "JavaScript", "level": "advanced", "years_of_experience": 3}
    ]'::jsonb,
    140,
    40,
    '2024-01-01T00:00:00Z',
    '2024-01-01T00:00:00Z'
  ),

  -- 用户9: 吴洋 - 产品助理
  (
    '00000000-0000-0000-0000-000000000009'::uuid,
    '吴洋',
    'wuyang@example.com',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=wuyang',
    'viewer',
    'active',
    '产品部',
    '产品助理',
    '[
      {"name": "需求分析", "level": "beginner", "years_of_experience": 1},
      {"name": "Axure", "level": "beginner", "years_of_experience": 1}
    ]'::jsonb,
    100,
    40,
    '2024-01-01T00:00:00Z',
    '2024-01-01T00:00:00Z'
  ),

  -- 用户10: 郑丽 - 移动端工程师
  (
    '00000000-0000-0000-0000-000000000010'::uuid,
    '郑丽',
    'zhengli@example.com',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=zhengli',
    'member',
    'active',
    '技术部',
    '移动端工程师',
    '[
      {"name": "React Native", "level": "advanced", "years_of_experience": 3},
      {"name": "Flutter", "level": "intermediate", "years_of_experience": 2},
      {"name": "iOS", "level": "intermediate", "years_of_experience": 2}
    ]'::jsonb,
    165,
    40,
    '2024-01-01T00:00:00Z',
    '2024-01-01T00:00:00Z'
  )
ON CONFLICT (email) DO NOTHING;

-- 注意：以下项目成员数据需要根据您实际的项目ID进行调整
-- 请先查询您的projects表获取真实的项目ID，然后替换下面的project_id值

-- 示例：如果您想为特定项目添加成员，可以使用以下格式：
-- INSERT INTO project_members (project_id, user_id, role, allocated_hours, actual_hours)
-- VALUES
--   ('您的项目ID'::uuid, '00000000-0000-0000-0000-000000000001'::uuid, 'owner', 20, 18),
--   ('您的项目ID'::uuid, '00000000-0000-0000-0000-000000000003'::uuid, 'member', 25, 22);

-- 创建完成提示
SELECT
  '✅ 模拟数据导入完成' AS status,
  (SELECT COUNT(*) FROM users) AS users_count,
  (SELECT COUNT(*) FROM project_members) AS members_count;
