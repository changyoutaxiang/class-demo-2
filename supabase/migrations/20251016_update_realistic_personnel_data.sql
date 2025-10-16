-- ============================================================================
-- 人员协作系统 - 真实用户数据(仅2个管理员)
-- 创建时间: 2025-10-16
-- 说明: 只使用真实存在的2个管理员用户,不创建任何虚拟用户
-- ============================================================================

-- 清空现有模拟数据
TRUNCATE users CASCADE;
TRUNCATE project_members CASCADE;

-- 插入真实管理员数据
-- 重要: 系统目前只有这2个真实用户,都拥有管理员权限
INSERT INTO users (id, name, email, avatar, role, status, department, position, skills, hourly_rate, max_weekly_hours, created_at, updated_at)
VALUES
  -- 管理员1: 王东
  (
    '00000000-0000-0000-0000-000000000001'::uuid,
    '王东',
    'wangdong@51talk.com',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=wangdong',
    'admin',
    'active',
    '技术部',
    '技术总监',
    '[
      {"name": "Next.js", "level": "expert", "years_of_experience": 5},
      {"name": "React", "level": "expert", "years_of_experience": 6},
      {"name": "TypeScript", "level": "expert", "years_of_experience": 5},
      {"name": "System Architecture", "level": "expert", "years_of_experience": 8},
      {"name": "项目管理", "level": "advanced", "years_of_experience": 7}
    ]'::jsonb,
    300,
    40,
    NOW(),
    NOW()
  ),

  -- 管理员2: 付小艺
  (
    '00000000-0000-0000-0000-000000000002'::uuid,
    '付小艺',
    'fuxiaoyi@51talk.com',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=fuxiaoyi',
    'admin',
    'active',
    '产品部',
    '产品经理',
    '[
      {"name": "Product Strategy", "level": "expert", "years_of_experience": 6},
      {"name": "User Research", "level": "expert", "years_of_experience": 5},
      {"name": "Agile", "level": "expert", "years_of_experience": 6},
      {"name": "需求分析", "level": "expert", "years_of_experience": 7},
      {"name": "Figma", "level": "advanced", "years_of_experience": 4}
    ]'::jsonb,
    250,
    40,
    NOW(),
    NOW()
  )
ON CONFLICT (email) DO NOTHING;

-- 创建完成提示
SELECT
  '✅ 真实用户数据已更新(仅2个管理员)' AS status,
  (SELECT COUNT(*) FROM users) AS total_users,
  (SELECT COUNT(*) FROM users WHERE role = 'admin') AS admin_users,
  (SELECT STRING_AGG(name || ' (' || email || ')', ', ') FROM users) AS user_list;

-- 显示部门统计
SELECT
  department,
  COUNT(*) AS count,
  STRING_AGG(name, ', ') AS members
FROM users
GROUP BY department
ORDER BY count DESC;
