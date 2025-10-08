# 人员协作系统 - 数据库设置指南

## 📋 概述

本指南将帮助您在Supabase中创建用户和项目成员管理系统的数据表，并导入模拟测试数据。

## 🗂️ 表结构说明

### 1. users 表（用户表）
存储系统所有用户的基本信息和扩展资料。

**字段列表：**
- `id` (UUID): 主键
- `auth_user_id` (UUID): 关联到auth.users（可选）
- `name` (TEXT): 用户名称
- `email` (TEXT): 邮箱（唯一）
- `avatar` (TEXT): 头像URL
- `role` (TEXT): 系统角色（admin/manager/member/viewer）
- `status` (TEXT): 状态（active/inactive/on_leave）
- `department` (TEXT): 部门
- `position` (TEXT): 职位
- `skills` (JSONB): 技能列表
- `hourly_rate` (NUMERIC): 小时费率
- `max_weekly_hours` (INTEGER): 每周最大工时（默认40）
- `created_at`, `updated_at`: 时间戳

### 2. project_members 表（项目成员表）
管理用户在各个项目中的成员关系和工作负载。

**字段列表：**
- `id` (UUID): 主键
- `project_id` (UUID): 关联到projects表
- `user_id` (UUID): 关联到users表
- `role` (TEXT): 项目角色（owner/admin/member/viewer）
- `joined_at` (TIMESTAMPTZ): 加入时间
- `allocated_hours` (NUMERIC): 分配工时
- `actual_hours` (NUMERIC): 实际工时
- `created_at`, `updated_at`: 时间戳

## 🚀 执行步骤

### 步骤1: 创建表结构

1. 打开Supabase Dashboard: https://zdgszsstnijidrcmnoqj.supabase.co
2. 进入 **SQL Editor**
3. 打开文件: `20251005_create_users_and_members_tables.sql`
4. 复制全部内容
5. 粘贴到SQL Editor并点击 **Run**
6. 等待执行完成，应该看到 "✅ 用户和项目成员表创建完成"

**预期结果：**
- ✅ 创建了 `users` 表
- ✅ 创建了 `project_members` 表
- ✅ 创建了必要的索引
- ✅ 创建了更新时间触发器
- ✅ 启用了RLS（行级安全）并配置了策略

### 步骤2: 导入模拟数据

1. 在同一个SQL Editor中
2. 打开文件: `20251005_seed_users_and_members.sql`
3. 复制全部内容
4. 粘贴并点击 **Run**
5. 等待执行完成，应该看到导入的用户数量

**预期结果：**
- ✅ 导入了10个模拟用户
- ✅ 包含不同部门、职位、技能的用户
- ✅ 工作负载数据准备就绪

### 步骤3: 验证数据

执行以下查询验证数据是否导入成功：

```sql
-- 查看所有用户
SELECT id, name, email, department, position, status, role
FROM users
ORDER BY name;

-- 查看用户统计
SELECT
  COUNT(*) as total_users,
  COUNT(*) FILTER (WHERE status = 'active') as active_users,
  COUNT(*) FILTER (WHERE role = 'admin') as admins,
  COUNT(*) FILTER (WHERE role = 'member') as members
FROM users;

-- 查看项目成员（如果有）
SELECT
  pm.id,
  pm.project_id,
  u.name as user_name,
  pm.role,
  pm.allocated_hours,
  pm.actual_hours
FROM project_members pm
JOIN users u ON pm.user_id = u.id;
```

## 📝 模拟用户列表

| 姓名 | 邮箱 | 部门 | 职位 | 角色 | 状态 |
|------|------|------|------|------|------|
| 张伟 | zhangwei@example.com | 技术部 | 技术总监 | admin | active |
| 李娜 | lina@example.com | 产品部 | 产品经理 | manager | active |
| 王强 | wangqiang@example.com | 技术部 | 前端工程师 | member | active |
| 刘芳 | liufang@example.com | 技术部 | 后端工程师 | member | active |
| 陈敏 | chenmin@example.com | 设计部 | UI/UX设计师 | member | active |
| 赵磊 | zhaolei@example.com | 技术部 | 全栈工程师 | member | active |
| 孙婷 | sunting@example.com | 测试部 | 测试工程师 | member | active |
| 周杰 | zhoujie@example.com | 技术部 | 前端工程师 | member | on_leave |
| 吴洋 | wuyang@example.com | 产品部 | 产品助理 | viewer | active |
| 郑丽 | zhengli@example.com | 技术部 | 移动端工程师 | member | active |

## 🔧 后续配置

### 为现有项目添加成员

如果您想为现有项目添加成员，请执行以下步骤：

1. **查询项目ID**:
```sql
SELECT id, name FROM projects ORDER BY created_at DESC LIMIT 10;
```

2. **添加成员**（替换YOUR_PROJECT_ID为实际的项目ID）:
```sql
INSERT INTO project_members (project_id, user_id, role, allocated_hours, actual_hours)
VALUES
  ('YOUR_PROJECT_ID'::uuid, 'user-001'::uuid, 'owner', 20, 18),
  ('YOUR_PROJECT_ID'::uuid, 'user-003'::uuid, 'member', 25, 22),
  ('YOUR_PROJECT_ID'::uuid, 'user-005'::uuid, 'member', 15, 16);
```

## ⚠️ 注意事项

1. **UUID格式**: 所有ID都使用UUID格式，导入时需要使用 `'id'::uuid` 进行类型转换
2. **唯一性约束**: email字段有唯一性约束，重复导入会失败（使用 ON CONFLICT DO NOTHING 忽略）
3. **外键约束**: project_members依赖projects表，请确保相关项目已存在
4. **RLS策略**: 表已启用RLS，确保您的用户有适当的权限访问数据
5. **生产环境**: 这些是测试数据，生产环境请使用真实用户数据

## 🔄 更新前端配置

数据导入成功后，您需要更新前端代码以使用Supabase数据：

1. **创建Supabase服务层**（推荐）:
   - 在 `lib/services/` 创建 `users.ts` 和 `members.ts`
   - 实现CRUD操作调用Supabase API
   - 替换members-store.ts中的mock数据调用

2. **或者直接修改store**:
   - 修改 `lib/stores/members-store.ts`
   - 将mock函数调用替换为Supabase查询
   - 保留localStorage作为离线缓存

## 📊 数据同步方案

**阶段1（当前）**:
- 数据存储在localStorage
- 手动导入测试数据到Supabase

**阶段2（推荐）**:
- 创建API路由调用Supabase
- 实现前端与后端数据同步
- 使用Supabase Realtime实时更新

**阶段3（完整版）**:
- 集成用户认证（NextAuth或Supabase Auth）
- 实现真实的用户注册和管理
- 替换模拟数据为真实用户系统

## 🆘 故障排除

### 问题1: UUID格式错误
```
错误: invalid input syntax for type uuid
解决: 确保使用 'id'::uuid 格式转换
```

### 问题2: 外键约束失败
```
错误: insert or update on table violates foreign key constraint
解决: 确保引用的项目ID在projects表中存在
```

### 问题3: 唯一性冲突
```
错误: duplicate key value violates unique constraint
解决: 使用 ON CONFLICT (email) DO NOTHING 或先清空表
```

## ✅ 验证清单

- [ ] users表创建成功
- [ ] project_members表创建成功
- [ ] 索引创建成功
- [ ] RLS策略创建成功
- [ ] 10个用户数据导入成功
- [ ] 可以在Table Editor中查看用户数据
- [ ] 前端应用可以读取用户数据

---

**创建时间**: 2025-10-05
**作者**: Claude Code
**版本**: 1.0 - 阶段0离线版本
