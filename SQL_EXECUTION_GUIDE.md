# SQL 执行指南

## 📋 准备工作

1. 打开您的 Supabase Dashboard
2. 进入 **SQL Editor**（左侧菜单）
3. 准备按顺序执行以下文件

## ✅ 执行步骤

### 步骤 1: 清理旧数据 🧹

**文件**: `STEP_BY_STEP_01_cleanup.sql`

**作用**: 删除可能存在的旧表、触发器、函数和策略

**执行方法**:
1. 在 SQL Editor 中创建新查询
2. 复制 `STEP_BY_STEP_01_cleanup.sql` 的全部内容
3. 点击 **Run** 按钮
4. 等待执行完成，应该看到 "✅ 步骤 1 完成：清理成功"

**注意**: 这一步会删除已有数据，请确保已备份重要数据！

---

### 步骤 2: 创建数据表 📊

**文件**: `STEP_BY_STEP_02_create_tables.sql`

**作用**: 创建3张核心表
- `ai_conversations` - 对话会话表
- `ai_messages` - 对话消息表
- `ai_conversation_contexts` - 上下文关联表

**执行方法**:
1. 创建新查询
2. 复制 `STEP_BY_STEP_02_create_tables.sql` 的全部内容
3. 点击 **Run**
4. 应该看到成功消息和表计数（都应该是1）

**验证**:
- 在左侧 **Table Editor** 中，您应该能看到3张新表

---

### 步骤 3: 创建索引 🔍

**文件**: `STEP_BY_STEP_03_create_indexes.sql`

**作用**: 为表添加索引，优化查询性能

**执行方法**:
1. 创建新查询
2. 复制 `STEP_BY_STEP_03_create_indexes.sql` 的全部内容
3. 点击 **Run**
4. 应该看到 "✅ 步骤 3 完成：索引创建成功"

---

### 步骤 4: 创建触发器 ⚡

**文件**: `STEP_BY_STEP_04_create_triggers.sql`

**作用**: 创建自动更新统计信息的触发器

**功能**:
- 自动更新 `updated_at` 时间戳
- 自动更新消息数量和token统计

**执行方法**:
1. 创建新查询
2. 复制 `STEP_BY_STEP_04_create_triggers.sql` 的全部内容
3. 点击 **Run**
4. 应该看到 "✅ 步骤 4 完成：触发器创建成功"

---

### 步骤 5: 启用 RLS 🔒

**文件**: `STEP_BY_STEP_05_enable_rls.sql`

**作用**: 启用行级安全策略，确保用户只能访问自己的数据

**执行方法**:
1. 创建新查询
2. 复制 `STEP_BY_STEP_05_enable_rls.sql` 的全部内容
3. 点击 **Run**
4. 应该看到 "✅ 步骤 5 完成：RLS 策略创建成功"

---

## 🎯 验证安装

执行完所有步骤后，请运行以下验证查询：

```sql
-- 检查表是否创建
SELECT
  (SELECT COUNT(*) FROM information_schema.tables WHERE table_name = 'ai_conversations') as conversations,
  (SELECT COUNT(*) FROM information_schema.tables WHERE table_name = 'ai_messages') as messages,
  (SELECT COUNT(*) FROM information_schema.tables WHERE table_name = 'ai_conversation_contexts') as contexts;

-- 检查 RLS 是否启用
SELECT
  tablename,
  rowsecurity
FROM pg_tables
WHERE tablename IN ('ai_conversations', 'ai_messages', 'ai_conversation_contexts');

-- 检查策略数量
SELECT
  schemaname,
  tablename,
  COUNT(*) as policy_count
FROM pg_policies
WHERE tablename IN ('ai_conversations', 'ai_messages', 'ai_conversation_contexts')
GROUP BY schemaname, tablename;
```

**预期结果**:
- 表计数：都应该是 1
- RLS 启用：`rowsecurity` 都应该是 `true`
- 策略数量：
  - ai_conversations: 4 个策略
  - ai_messages: 2 个策略
  - ai_conversation_contexts: 3 个策略

---

## ❌ 常见错误及解决方案

### 错误 1: "relation auth.users does not exist"

**原因**: 您的 Supabase 项目可能没有启用认证

**解决方案**:
1. 进入 **Authentication** 设置
2. 确保认证已启用
3. 重新执行 SQL

### 错误 2: "language plpgsql does not exist"

**原因**: PostgreSQL 扩展未启用

**解决方案**:
```sql
CREATE EXTENSION IF NOT EXISTS plpgsql;
```

### 错误 3: "permission denied"

**原因**: 当前用户没有足够权限

**解决方案**:
- 确保使用的是项目的 **Service Role Key**
- 或者在 Supabase Dashboard 中执行（推荐）

### 错误 4: 某个步骤执行失败

**解决方案**:
1. 从步骤1重新开始
2. 仔细查看错误信息
3. 如果问题持续，请联系支持

---

## 📞 需要帮助？

如果遇到问题：
1. 复制完整的错误信息
2. 告诉我您执行到哪一步
3. 我会帮您诊断问题

---

## ✨ 执行成功后

恭喜！您已经成功创建了 AI 对话系统的数据库结构。

**下一步**:
1. 确认环境变量已配置（`.env.local`）
2. 确认依赖已安装（`npm install tiktoken`）
3. 重启开发服务器（`npm run dev`）
4. 开始实现前端 UI 或测试后端 API

**测试 API**:
```bash
# 创建测试对话
curl -X POST http://localhost:3000/api/ai/conversations \
  -H "Content-Type: application/json" \
  -d '{"title":"测试对话"}'
```
