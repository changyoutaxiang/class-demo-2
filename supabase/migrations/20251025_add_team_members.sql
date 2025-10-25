-- ============================================================================
-- 添加团队成员（虚拟用户 - 不需要登录）
-- 创建时间: 2025-10-25
-- 用途: 为项目和任务分配添加团队成员
-- ============================================================================

-- 插入团队成员数据
-- 注意：这些用户不需要登录，所以 auth_user_id 为 NULL
INSERT INTO users (id, auth_user_id, name, email, role, status, department, created_at, updated_at)
VALUES
  -- 1. 孙可
  (
    'a0000000-0000-0000-0000-000000000001'::uuid,
    NULL,
    '孙可',
    'sunke001@51talk.com',
    'member',
    'active',
    '技术部',
    NOW(),
    NOW()
  ),

  -- 2. 杨世文
  (
    'a0000000-0000-0000-0000-000000000002'::uuid,
    NULL,
    '杨世文',
    'yangshiwen001@51talk.com',
    'member',
    'active',
    '技术部',
    NOW(),
    NOW()
  ),

  -- 3. Laith
  (
    'a0000000-0000-0000-0000-000000000003'::uuid,
    NULL,
    'Laith',
    'laithalhawamdeh@51talk.com',
    'member',
    'active',
    '技术部',
    NOW(),
    NOW()
  ),

  -- 4. 李雨熹
  (
    'a0000000-0000-0000-0000-000000000004'::uuid,
    NULL,
    '李雨熹',
    'liyuxi001@51talk.com',
    'member',
    'active',
    '技术部',
    NOW(),
    NOW()
  ),

  -- 5. Rehab
  (
    'a0000000-0000-0000-0000-000000000005'::uuid,
    NULL,
    'Rehab',
    'rehabalsaeidi2@gmail.com',
    'member',
    'active',
    '技术部',
    NOW(),
    NOW()
  ),

  -- 6. Qays
  (
    'a0000000-0000-0000-0000-000000000006'::uuid,
    NULL,
    'Qays',
    'abumahfouzqays@51talk.com',
    'member',
    'active',
    '技术部',
    NOW(),
    NOW()
  ),

  -- 7. 谷鸿基
  (
    'a0000000-0000-0000-0000-000000000007'::uuid,
    NULL,
    '谷鸿基',
    'guhongji001@51talk.com',
    'member',
    'active',
    '技术部',
    NOW(),
    NOW()
  ),

  -- 8. 谢雯萱
  (
    'a0000000-0000-0000-0000-000000000008'::uuid,
    NULL,
    '谢雯萱',
    'xiewenxuan001@51talk.com',
    'member',
    'active',
    '技术部',
    NOW(),
    NOW()
  ),

  -- 9. Ahmed
  (
    'a0000000-0000-0000-0000-000000000009'::uuid,
    NULL,
    'Ahmed',
    'ahmedmoah@51talk.com',
    'member',
    'active',
    '技术部',
    NOW(),
    NOW()
  ),

  -- 10. 金倩如
  (
    'a0000000-0000-0000-0000-000000000010'::uuid,
    NULL,
    '金倩如',
    'jinqianru001@51talk.com',
    'member',
    'active',
    '技术部',
    NOW(),
    NOW()
  ),

  -- 11. Reda（自动生成邮箱）
  (
    'a0000000-0000-0000-0000-000000000011'::uuid,
    NULL,
    'Reda',
    'reda001@51talk.com',
    'member',
    'active',
    '技术部',
    NOW(),
    NOW()
  ),

  -- 12. 刘京楠
  (
    'a0000000-0000-0000-0000-000000000012'::uuid,
    NULL,
    '刘京楠',
    'liujingnan001@51talk.com',
    'member',
    'active',
    '技术部',
    NOW(),
    NOW()
  ),

  -- 13. Khalifa（自动生成邮箱）
  (
    'a0000000-0000-0000-0000-000000000013'::uuid,
    NULL,
    'Khalifa',
    'khalifa001@51talk.com',
    'member',
    'active',
    '技术部',
    NOW(),
    NOW()
  ),

  -- 14. Moustafa（自动生成邮箱）
  (
    'a0000000-0000-0000-0000-000000000014'::uuid,
    NULL,
    'Moustafa',
    'moustafa001@51talk.com',
    'member',
    'active',
    '技术部',
    NOW(),
    NOW()
  ),

  -- 15. Atef（自动生成邮箱）
  (
    'a0000000-0000-0000-0000-000000000015'::uuid,
    NULL,
    'Atef',
    'atef001@51talk.com',
    'member',
    'active',
    '技术部',
    NOW(),
    NOW()
  ),

  -- 16. Omar（自动生成邮箱）
  (
    'a0000000-0000-0000-0000-000000000016'::uuid,
    NULL,
    'Omar',
    'omar001@51talk.com',
    'member',
    'active',
    '技术部',
    NOW(),
    NOW()
  ),

  -- 17. 王睿
  (
    'a0000000-0000-0000-0000-000000000017'::uuid,
    NULL,
    '王睿',
    'wangrui001@51talk.com',
    'member',
    'active',
    '技术部',
    NOW(),
    NOW()
  )
ON CONFLICT (email) DO NOTHING;

-- 验证插入结果
SELECT
  '✅ 团队成员添加完成' AS status,
  COUNT(*) AS new_members_count
FROM users
WHERE email LIKE '%@51talk.com' OR email LIKE '%@gmail.com';

-- 显示所有团队成员
SELECT
  id,
  name,
  email,
  department,
  role,
  status,
  created_at
FROM users
ORDER BY created_at DESC;
