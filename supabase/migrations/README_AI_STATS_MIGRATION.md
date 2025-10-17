# AI 统计功能数据库迁移指南

> 📅 创建日期: 2025-01-17
> 🎯 目的: 为 AI 使用统计功能添加必要的数据库字段和函数

---

## 📋 迁移文件清单

本次修复包含 2 个迁移文件:

1. **`20250117_add_ai_usage_tracking_fields.sql`** - 添加统计字段和视图
2. **`20250117_add_increment_ai_feature_usage_function.sql`** - 添加原子性递增函数

---

## 🚀 执行步骤

### 方式 1: Supabase Dashboard (推荐)

1. 登录 [Supabase Dashboard](https://app.supabase.com)
2. 进入你的项目
3. 导航到 **SQL Editor** → **New query**
4. 按顺序执行以下迁移:

#### 步骤 1: 添加统计字段
复制 `20250117_add_ai_usage_tracking_fields.sql` 的内容到 SQL 编辑器并执行。

**预期结果**:
- ✅ `ai_conversations` 表增加 `total_tokens_used` 字段
- ✅ `ai_messages` 表增加 `token_count`, `model_used` 字段
- ✅ `ai_generation_logs` 表确保有 `tokens_used` JSONB 字段
- ✅ 创建 3 个索引 (提升查询性能)
- ✅ 创建 `user_ai_usage_summary` 视图
- ✅ 创建 `get_user_ai_usage_stats()` 函数

#### 步骤 2: 添加递增函数
复制 `20250117_add_increment_ai_feature_usage_function.sql` 的内容到 SQL 编辑器并执行。

**预期结果**:
- ✅ `ai_feature_configs` 表增加 `usage_count`, `last_used_at` 字段
- ✅ 创建 `increment_ai_feature_usage()` 简单版本
- ✅ 创建 `increment_ai_feature_usage_with_stats()` 增强版本
- ✅ 创建 2 个索引 (优化计数查询)

### 方式 2: Supabase CLI

如果你使用 Supabase CLI:

```bash
# 确保你在项目根目录
cd /path/to/project-manager

# 应用所有待执行的迁移
npx supabase migration up

# 或者手动执行指定迁移
npx supabase migration up 20250117_add_ai_usage_tracking_fields
npx supabase migration up 20250117_add_increment_ai_feature_usage_function
```

---

## ✅ 验证迁移成功

### 1. 检查字段是否添加成功

在 Supabase SQL Editor 中执行:

```sql
-- 检查 ai_conversations 表
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'ai_conversations'
  AND column_name IN ('total_tokens_used');

-- 预期结果: 1 行，显示 total_tokens_used INTEGER

-- 检查 ai_messages 表
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'ai_messages'
  AND column_name IN ('token_count', 'model_used');

-- 预期结果: 2 行，显示 token_count INTEGER 和 model_used TEXT

-- 检查 ai_generation_logs 表
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'ai_generation_logs'
  AND column_name = 'tokens_used';

-- 预期结果: 1 行，显示 tokens_used JSONB

-- 检查 ai_feature_configs 表
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'ai_feature_configs'
  AND column_name IN ('usage_count', 'last_used_at');

-- 预期结果: 2 行，显示 usage_count INTEGER 和 last_used_at TIMESTAMPTZ
```

### 2. 检查索引是否创建成功

```sql
SELECT indexname, tablename
FROM pg_indexes
WHERE tablename IN ('ai_conversations', 'ai_messages', 'ai_generation_logs', 'ai_feature_configs')
  AND indexname LIKE '%token%' OR indexname LIKE '%usage%';

-- 预期结果: 至少 5 个索引
-- - idx_ai_conversations_user_tokens
-- - idx_ai_messages_model_tokens
-- - idx_ai_messages_conversation_tokens
-- - idx_ai_generation_logs_tokens_used_gin
-- - idx_ai_feature_configs_usage
```

### 3. 检查函数是否创建成功

```sql
SELECT routine_name, routine_type
FROM information_schema.routines
WHERE routine_name LIKE '%ai%usage%';

-- 预期结果:
-- - increment_ai_feature_usage
-- - increment_ai_feature_usage_with_stats
-- - get_user_ai_usage_stats
```

### 4. 检查视图是否创建成功

```sql
SELECT table_name, table_type
FROM information_schema.tables
WHERE table_name = 'user_ai_usage_summary';

-- 预期结果: 1 行，显示 VIEW
```

### 5. 使用验证脚本 (推荐)

在项目目录运行:

```bash
npm run verify:ai-stats
```

**预期输出**:
```
🔍 开始验证 AI 使用统计数据...

📋 表: ai_messages
────────────────────────────────────────────────────────────────────────────────
  总记录数: X
  有数据的记录: Y
  数据覆盖率: Z%

  ✅ 无问题

...

════════════════════════════════════════════════════════════════════════════════
✅ 所有表验证通过,无问题!
════════════════════════════════════════════════════════════════════════════════
```

---

## 🔧 回滚指南

如果迁移出现问题,可以执行以下回滚操作:

```sql
-- 警告: 这会删除所有 token 统计数据!
-- 仅在必要时执行

-- 回滚步骤 2
DROP FUNCTION IF EXISTS increment_ai_feature_usage_with_stats(TEXT, INTEGER, TEXT, INTEGER, BOOLEAN, TEXT);
DROP FUNCTION IF EXISTS increment_ai_feature_usage(TEXT);
DROP INDEX IF EXISTS idx_ai_feature_configs_usage;
DROP INDEX IF EXISTS idx_ai_feature_configs_last_used;
ALTER TABLE ai_feature_configs DROP COLUMN IF EXISTS usage_count;
ALTER TABLE ai_feature_configs DROP COLUMN IF EXISTS last_used_at;

-- 回滚步骤 1
DROP FUNCTION IF EXISTS get_user_ai_usage_stats(UUID, TIMESTAMPTZ, TIMESTAMPTZ);
DROP VIEW IF EXISTS user_ai_usage_summary;
DROP INDEX IF EXISTS idx_ai_generation_logs_tokens_used_gin;
DROP INDEX IF EXISTS idx_ai_messages_conversation_tokens;
DROP INDEX IF EXISTS idx_ai_messages_model_tokens;
DROP INDEX IF EXISTS idx_ai_conversations_user_tokens;
ALTER TABLE ai_generation_logs DROP COLUMN IF EXISTS tokens_used;
ALTER TABLE ai_messages DROP COLUMN IF EXISTS model_used;
ALTER TABLE ai_messages DROP COLUMN IF EXISTS token_count;
ALTER TABLE ai_conversations DROP COLUMN IF EXISTS total_tokens_used;
```

---

## 📊 数据修复 (可选)

如果你的数据库中已有对话记录,但 `total_tokens_used` 为 0,可以运行以下数据修复脚本:

```sql
-- 从 ai_messages 累加 token_count 到 ai_conversations
UPDATE ai_conversations ac
SET total_tokens_used = (
  SELECT COALESCE(SUM(am.token_count), 0)
  FROM ai_messages am
  WHERE am.conversation_id = ac.id
)
WHERE ac.total_tokens_used = 0
  AND EXISTS (
    SELECT 1 FROM ai_messages am
    WHERE am.conversation_id = ac.id
    AND am.token_count > 0
  );

-- 查看修复结果
SELECT
  COUNT(*) FILTER (WHERE total_tokens_used = 0) AS zero_tokens_count,
  COUNT(*) FILTER (WHERE total_tokens_used > 0) AS non_zero_tokens_count,
  SUM(total_tokens_used) AS total_tokens_all_conversations
FROM ai_conversations;
```

**注意**: 只有在确认旧对话的 token 数据需要累加时才运行此脚本。新的对话会自动累加。

---

## 🎯 后续测试

迁移完成后,建议进行以下测试:

### 1. 测试对话 Token 追踪

1. 访问 `/ai` 页面
2. 发送一条消息 (例如: "帮我规划一个网站项目")
3. 在 Supabase SQL Editor 中执行:

```sql
SELECT
  am.id,
  am.role,
  am.token_count,
  am.model_used,
  am.created_at
FROM ai_messages am
ORDER BY am.created_at DESC
LIMIT 5;

-- 预期: 最新的 assistant 消息应该有 token_count 和 model_used
```

### 2. 测试项目生成 Token 追踪

1. 使用 AI 生成一个项目
2. 在 Supabase SQL Editor 中执行:

```sql
SELECT
  agl.id,
  agl.model_used,
  agl.tokens_used,
  agl.generation_time_ms,
  agl.created_at
FROM ai_generation_logs agl
ORDER BY agl.created_at DESC
LIMIT 5;

-- 预期: 最新的生成日志应该有完整的 tokens_used JSONB 数据
```

### 3. 测试功能计数

1. 使用任意 AI 功能
2. 在 Supabase SQL Editor 中执行:

```sql
SELECT
  feature_key,
  feature_name,
  usage_count,
  last_used_at
FROM ai_feature_configs
ORDER BY usage_count DESC NULLS LAST
LIMIT 10;

-- 预期: 使用的功能的 usage_count 应该递增
```

### 4. 测试统计 API

1. 访问 `/settings` 页面
2. 查看 AI 使用统计卡片
3. 切换时间范围 (今日、本周、本月、今年)

**预期结果**:
- ✅ 显示真实的 Token 数量 (而非模拟数据)
- ✅ 显示真实的模型使用分布
- ✅ 显示真实的功能使用排行
- ✅ 如果无数据,显示空状态提示

---

## ❓ 常见问题

### Q1: 迁移执行失败,提示 "column already exists"

**原因**: 该字段已经存在 (可能之前手动添加过)

**解决**: 迁移脚本中已使用 `ADD COLUMN IF NOT EXISTS`,正常情况下不会报错。如果确实报错,可以:
- 检查是否执行了旧版本的迁移
- 手动删除冲突字段后重新执行

### Q2: 统计页面仍然显示空数据

**排查步骤**:
1. 确认迁移已成功执行 (运行上述验证 SQL)
2. 确认有真实 AI 调用记录 (运行 `npm run verify:ai-stats`)
3. 检查浏览器控制台是否有 API 错误
4. 检查 API 日志 (Supabase Dashboard → Logs)

### Q3: usage_count 不递增

**排查步骤**:
1. 确认 `increment_ai_feature_usage_with_stats` 函数已创建
2. 检查 `unified-service.ts` 的 `logUsage` 方法是否被调用
3. 查看服务端日志是否有 RPC 调用错误

### Q4: 数据修复脚本执行后 total_tokens_used 仍为 0

**可能原因**:
- `ai_messages` 表本身的 `token_count` 就是 0 或 null
- 需要先有新的 AI 调用来填充 `ai_messages.token_count`

**解决**: 执行一次新的 AI 对话,然后再运行数据修复脚本

---

## 📚 相关文档

- [AI统计功能修复完成报告](./AI统计功能修复完成报告.md) - 完整修复说明
- [设置页AI统计修复优化方案](./设置页AI统计修复优化方案.md) - 原始需求文档
- [验证脚本](../scripts/verify-ai-usage-stats.ts) - 数据验证工具

---

**🎊 祝你迁移顺利!** 如有问题,请参考上述文档或联系开发团队。
