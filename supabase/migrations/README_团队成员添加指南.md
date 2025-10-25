# 团队成员添加与数据库结构更新指南

## 📋 概述

本指南将帮助你完成以下任务：
1. 添加 17 位团队成员（虚拟用户，不需要登录）
2. 更新数据库结构，让项目和任务可以分配给这些团队成员
3. 区分"创建者"和"负责人"的概念

## 🎯 核心概念

### 用户类型
- **登录用户** (`auth.users`): 王东、傅肖忆等需要登录系统的用户
- **虚拟用户** (`users` 表，`auth_user_id = NULL`): 团队成员，作为项目/任务负责人，但不需要登录

### 字段说明
- **`created_by`**: 记录"谁创建了这个项目/任务"（引用 `auth.users`）
- **`owner_id`** (projects): 项目负责人（引用 `users` 表）
- **`assigned_to`** (tasks): 任务负责人（引用 `users` 表）
- **`owner`** (projects/tasks): 文本字段，保留作为备用

## 🚀 执行步骤

### 步骤 1: 添加超级管理员用户（王东、傅肖忆）

1. 打开 Supabase Dashboard SQL Editor
2. 打开文件：`20251025_add_admin_users.sql`
3. 复制全部内容并执行
4. 等待执行完成，应该看到 "✅ 管理员用户添加完成"

**超级管理员列表**（2 人）：

| 姓名 | 邮箱 | 部门 | 职位 | 角色 | 状态 | 说明 |
|------|------|------|------|------|------|------|
| 王东 | wangdong@51talk.com | 技术部 | 项目负责人 | admin | active | 可登录 + 可被分配 |
| 傅肖忆 | fuxiaoyi@51talk.com | 技术部 | 项目负责人 | admin | active | 可登录 + 可被分配 |

⚠️ **重要说明**：
- 这两位用户需要登录系统，所以必须先在 `auth.users` 中注册
- 脚本会自动查找 `auth.users` 中的记录并关联
- 如果 `auth.users` 中没有记录，会先创建虚拟用户，后续再关联

### 步骤 2: 添加团队成员

1. 在同一个 SQL Editor 中
2. 打开文件：`20251025_add_team_members.sql`
3. 复制全部内容并执行
4. 等待执行完成，应该看到 "✅ 团队成员添加完成"

**添加的团队成员列表**（17 人）：

| 姓名 | 邮箱 | 部门 | 状态 |
|------|------|------|------|
| 孙可 | sunke001@51talk.com | 技术部 | active |
| 杨世文 | yangshiwen001@51talk.com | 技术部 | active |
| Laith | laithalhawamdeh@51talk.com | 技术部 | active |
| 李雨熹 | liyuxi001@51talk.com | 技术部 | active |
| Rehab | rehabalsaeidi2@gmail.com | 技术部 | active |
| Qays | abumahfouzqays@51talk.com | 技术部 | active |
| 谷鸿基 | guhongji001@51talk.com | 技术部 | active |
| 谢雯萱 | xiewenxuan001@51talk.com | 技术部 | active |
| Ahmed | ahmedmoah@51talk.com | 技术部 | active |
| 金倩如 | jinqianru001@51talk.com | 技术部 | active |
| Reda | reda001@51talk.com | 技术部 | active |
| 刘京楠 | liujingnan001@51talk.com | 技术部 | active |
| Khalifa | khalifa001@51talk.com | 技术部 | active |
| Moustafa | moustafa001@51talk.com | 技术部 | active |
| Atef | atef001@51talk.com | 技术部 | active |
| Omar | omar001@51talk.com | 技术部 | active |
| 王睿 | wangrui001@51talk.com | 技术部 | active |

### 步骤 3: 更新数据库结构

1. 在同一个 SQL Editor 中
2. 打开文件：`20251025_update_project_task_owner_fields.sql`
3. 复制全部内容并执行
4. 等待执行完成，应该看到 "✅ 项目和任务负责人字段更新完成"

**数据库变更摘要**：

#### `projects` 表
- ✅ 新增 `owner_id` (UUID) - 引用 `users.id`（项目负责人）
- ✅ 新增 `created_by` (UUID) - 引用 `auth.users.id`（创建者）
- ✅ 保留 `owner` (VARCHAR) - 文本字段备用

#### `tasks` 表
- ✅ 修改 `assigned_to` - 从引用 `auth.users` 改为引用 `users`（任务负责人）
- ✅ 新增 `created_by` (UUID) - 引用 `auth.users.id`（创建者）
- ✅ 保留 `owner` (VARCHAR) - 文本字段备用
- ⚠️  原有 `assigned_to` 数据已备份到 `assigned_to_backup` 列

### 步骤 4: 验证数据

执行以下 SQL 验证数据是否正确：

```sql
-- 查看所有用户（包括管理员和团队成员）
SELECT
  id,
  name,
  email,
  department,
  role,
  status,
  CASE
    WHEN auth_user_id IS NOT NULL THEN '✅ 可登录'
    ELSE '❌ 虚拟用户'
  END AS login_status
FROM users
WHERE email LIKE '%@51talk.com' OR email LIKE '%@gmail.com'
ORDER BY role DESC, name;

-- 仅查看管理员
SELECT
  id,
  name,
  email,
  role,
  CASE
    WHEN auth_user_id IS NOT NULL THEN '✅ 已关联登录账号'
    ELSE '⚠️  未关联登录账号'
  END AS auth_status
FROM users
WHERE role = 'admin'
ORDER BY name;

-- 查看项目表结构
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'projects'
  AND column_name IN ('owner_id', 'owner', 'created_by')
ORDER BY ordinal_position;

-- 查看任务表结构
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'tasks'
  AND column_name IN ('assigned_to', 'owner', 'created_by')
ORDER BY ordinal_position;

-- 统计用户数量
SELECT
  COUNT(*) FILTER (WHERE role = 'admin') as admin_count,
  COUNT(*) FILTER (WHERE role = 'member') as member_count,
  COUNT(*) FILTER (WHERE auth_user_id IS NOT NULL) as login_users_count,
  COUNT(*) FILTER (WHERE auth_user_id IS NULL) as virtual_users_count,
  COUNT(*) as total_users
FROM users;
```

## 📝 使用示例

### 1. 为项目分配负责人

```sql
-- 方式 1：通过邮箱查找用户 ID
UPDATE projects
SET owner_id = (
  SELECT id FROM users WHERE email = 'sunke001@51talk.com'
)
WHERE id = 'YOUR_PROJECT_ID'::uuid;

-- 方式 2：直接使用 UUID
UPDATE projects
SET owner_id = 'a0000000-0000-0000-0000-000000000001'::uuid  -- 孙可
WHERE id = 'YOUR_PROJECT_ID'::uuid;
```

### 2. 为任务分配负责人

```sql
-- 为任务分配负责人
UPDATE tasks
SET assigned_to = (
  SELECT id FROM users WHERE email = 'yangshiwen001@51talk.com'
)
WHERE id = 'YOUR_TASK_ID'::uuid;
```

### 3. 查询项目及其负责人

```sql
SELECT
  p.id,
  p.name AS project_name,
  u.name AS owner_name,
  u.email AS owner_email,
  p.status,
  p.priority
FROM projects p
LEFT JOIN users u ON p.owner_id = u.id
ORDER BY p.created_at DESC;
```

### 4. 查询任务及其负责人

```sql
SELECT
  t.id,
  t.name AS task_name,
  u.name AS assigned_to_name,
  u.email AS assigned_to_email,
  t.status,
  t.priority
FROM tasks t
LEFT JOIN users u ON t.assigned_to = u.id
WHERE t.project_id = 'YOUR_PROJECT_ID'::uuid
ORDER BY t.position;
```

## 🔄 前端代码更新

执行完数据库迁移后，你需要更新前端代码：

### 1. 创建用户选择组件

```typescript
// components/user-select.tsx
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase/client'

export function UserSelect({ value, onChange }: { value?: string; onChange: (value: string) => void }) {
  const { data: users = [] } = useQuery({
    queryKey: ['users', 'active'],
    queryFn: async () => {
      const { data } = await supabase
        .from('users')
        .select('id, name, email, department')
        .eq('status', 'active')
        .order('name')
      return data || []
    }
  })

  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger>
        <SelectValue placeholder="选择负责人" />
      </SelectTrigger>
      <SelectContent>
        {users.map(user => (
          <SelectItem key={user.id} value={user.id}>
            {user.name} - {user.department}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
```

### 2. 更新项目编辑组件

```typescript
// 在项目编辑表单中使用
<UserSelect
  value={project.owner_id}
  onChange={(userId) => {
    // 更新项目负责人
    updateProject({ owner_id: userId })
  }}
/>
```

### 3. 更新任务编辑组件

```typescript
// 在任务编辑表单中使用
<UserSelect
  value={task.assigned_to}
  onChange={(userId) => {
    // 更新任务负责人
    updateTask({ assigned_to: userId })
  }}
/>
```

### 4. 创建 API 路由

```typescript
// app/api/users/route.ts
import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET() {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('users')
    .select('id, name, email, department, position, status')
    .eq('status', 'active')
    .order('name')

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ data })
}
```

## ⚠️ 重要注意事项

1. **数据备份**
   - 原有的 `tasks.assigned_to` 数据已备份到 `assigned_to_backup` 列
   - 如需恢复，请手动将 `auth.users` 的 UUID 映射到 `users` 表

2. **RLS 策略**
   - `users` 表已启用 RLS，所有活跃用户都可以查看
   - 只有管理员可以添加/编辑/删除用户

3. **虚拟用户的限制**
   - 虚拟用户不能登录系统（`auth_user_id = NULL`）
   - 只能作为项目/任务负责人被分配
   - 如需转为登录用户，需要创建 `auth.users` 记录并关联

4. **UUID 格式**
   - 所有用户 ID 都是 UUID 格式
   - 使用时需要进行类型转换：`'id'::uuid`

5. **外键约束**
   - `projects.owner_id` 和 `tasks.assigned_to` 都有外键约束
   - 删除用户时会自动将相关项目/任务的负责人字段设为 NULL

## 📊 数据统计查询

```sql
-- 1. 统计每个用户负责的项目数量
SELECT
  u.name,
  u.email,
  COUNT(p.id) as project_count
FROM users u
LEFT JOIN projects p ON u.id = p.owner_id
WHERE u.auth_user_id IS NULL  -- 仅虚拟用户
GROUP BY u.id, u.name, u.email
ORDER BY project_count DESC;

-- 2. 统计每个用户负责的任务数量
SELECT
  u.name,
  u.email,
  COUNT(t.id) as task_count
FROM users u
LEFT JOIN tasks t ON u.id = t.assigned_to
WHERE u.auth_user_id IS NULL  -- 仅虚拟用户
GROUP BY u.id, u.name, u.email
ORDER BY task_count DESC;

-- 3. 查看工作负载分布
SELECT
  u.name,
  COUNT(DISTINCT p.id) as project_count,
  COUNT(DISTINCT t.id) as task_count,
  COUNT(DISTINCT t.id) FILTER (WHERE t.status = 'in_progress') as active_tasks
FROM users u
LEFT JOIN projects p ON u.id = p.owner_id
LEFT JOIN tasks t ON u.id = t.assigned_to
WHERE u.auth_user_id IS NULL
GROUP BY u.id, u.name
ORDER BY task_count DESC;
```

## 🆘 故障排除

### 问题 1: 外键约束冲突
```
错误: update or delete on table "users" violates foreign key constraint
解决: 删除用户前，先将相关项目/任务的负责人字段设为 NULL
```

### 问题 2: UUID 格式错误
```
错误: invalid input syntax for type uuid
解决: 使用 'id'::uuid 进行类型转换
```

### 问题 3: RLS 权限不足
```
错误: new row violates row-level security policy
解决: 确保当前登录用户有 admin 角色，或者使用 service role key
```

### 问题 4: 邮箱冲突
```
错误: duplicate key value violates unique constraint "users_email_key"
解决: 使用 ON CONFLICT (email) DO NOTHING 或先检查邮箱是否已存在
```

## ✅ 验证清单

- [ ] 2 位超级管理员添加成功（王东、傅肖忆）
- [ ] 管理员用户已关联 auth.users（可登录）
- [ ] 17 位团队成员添加成功
- [ ] `projects.owner_id` 字段创建成功
- [ ] `projects.created_by` 字段创建成功
- [ ] `tasks.assigned_to` 字段修改成功（引用 users 表）
- [ ] `tasks.created_by` 字段创建成功
- [ ] 所有索引创建成功
- [ ] 可以在 Table Editor 中查看用户数据
- [ ] 可以为项目分配负责人（包括管理员和团队成员）
- [ ] 可以为任务分配负责人（包括管理员和团队成员）
- [ ] 前端 UI 可以选择团队成员

---

**创建时间**: 2025-10-25
**版本**: 1.0
**作者**: Claude Code
