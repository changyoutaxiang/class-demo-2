# Day 11: 数据库迁移修复记录

## 问题概述

在执行 Day 11 的性能索引迁移文件和触发器迁移文件时，遇到了多个字段名不匹配的错误。这些错误是因为初始版本假设了某些字段存在，但实际数据库结构有所不同。

---

## 迁移文件清单

### 索引迁移
- ❌ `20251007_performance_indexes.sql` - 原始版本（有字段错误）
- ✅ `20251007_performance_indexes_v2.sql` - **修复版本（推荐使用）**

### 触发器迁移
- ❌ `20251007_statistics_triggers.sql` - 原始版本（有 deleted_at 错误）
- ✅ `20251007_statistics_triggers_v2.sql` - **修复版本（推荐使用）**

---

## 发现并修复的问题

### 索引迁移文件的问题 (5个)

### 问题 1: tasks.assigned_to 字段不存在
**错误信息**:
```
ERROR: 42703: column "assigned_to" does not exist
```

**原因**:
- `tasks` 表使用的是 `owner` 字段，不是 `assigned_to`
- 查看 `supabase/schema.sql` 第 41 行确认字段名为 `owner`

**修复**:
```sql
-- ❌ 错误
CREATE INDEX IF NOT EXISTS idx_tasks_assigned_to ON tasks(assigned_to);
CREATE INDEX IF NOT EXISTS idx_tasks_assignee_status ON tasks(assigned_to, status);

-- ✅ 正确
CREATE INDEX IF NOT EXISTS idx_tasks_owner ON tasks(owner);
CREATE INDEX IF NOT EXISTS idx_tasks_owner_status ON tasks(owner, status);
```

---

### 问题 2: files 表不存在
**错误信息**:
```
ERROR: 42P01: relation "files" does not exist
```

**原因**:
- 项目使用的是 `attachments` 表，不存在 `files` 表
- `attachments` 表在 `supabase/schema.sql` 第 116 行定义

**修复**:
```sql
-- ❌ 错误：使用不存在的 files 表
CREATE INDEX IF NOT EXISTS idx_files_project_id ON files(project_id);

-- ✅ 正确：使用 attachments 表
CREATE INDEX IF NOT EXISTS idx_attachments_project_id ON attachments(project_id);
CREATE INDEX IF NOT EXISTS idx_attachments_subtask_id ON attachments(subtask_id);
```

---

### 问题 3: attachments.created_by 字段不存在
**错误信息**:
```
ERROR: 42703: column "created_by" does not exist
```

**原因**:
- `attachments` 表使用的是 `uploaded_by` 字段，不是 `created_by`
- 查看表结构确认字段名为 `uploaded_by` (第 125 行)

**修复**:
```sql
-- ❌ 错误
CREATE INDEX IF NOT EXISTS idx_attachments_created_by ON attachments(created_by);

-- ✅ 正确
CREATE INDEX IF NOT EXISTS idx_attachments_uploaded_by ON attachments(uploaded_by);
```

---

### 问题 4: time_entries.user_id 字段不存在
**错误信息**:
```
ERROR: 42703: column "user_id" does not exist
CONTEXT: SQL statement "CREATE INDEX IF NOT EXISTS idx_time_entries_user_id ON time_entries(user_id)"
```

**原因**:
- `time_entries` 表**没有** `user_id` 字段
- 表结构只包含：`id`, `task_id`, `subtask_id`, `start_time`, `end_time`, `duration_minutes`, `description`, `created_at`

**修复**:
```sql
-- ❌ 错误：user_id 字段不存在
CREATE INDEX IF NOT EXISTS idx_time_entries_user_id ON time_entries(user_id);

-- ✅ 正确：改为索引 subtask_id
CREATE INDEX IF NOT EXISTS idx_time_entries_subtask_id ON time_entries(subtask_id);
```

---

### 问题 5: ai_conversations.project_id 字段不存在
**错误信息**:
```
ERROR: 42703: column "project_id" does not exist
CONTEXT: SQL statement "CREATE INDEX IF NOT EXISTS idx_ai_conversations_project_id ON ai_conversations(project_id)"
```

**原因**:
- `ai_conversations` 表**没有** `project_id` 字段
- 实际表结构：`id`, `user_id`, `title`, `last_message_at`, `message_count`, `total_tokens_used`, `metadata`, `created_at`, `updated_at`

**修复**:
```sql
-- ❌ 错误：project_id 字段不存在
CREATE INDEX IF NOT EXISTS idx_ai_conversations_project_id ON ai_conversations(project_id);

-- ✅ 正确：添加字段存在性检查
IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'ai_conversations' AND column_name = 'project_id'
) THEN
    CREATE INDEX IF NOT EXISTS idx_ai_conversations_project_id ON ai_conversations(project_id);
END IF;

-- ✅ 正确：使用实际存在的字段
CREATE INDEX IF NOT EXISTS idx_ai_conversations_last_message_at ON ai_conversations(last_message_at DESC);
```

---

## 最终解决方案

创建了健壮版本 `20251007_performance_indexes_v2.sql`，具有以下特性：

### 1. 智能字段检查
```sql
-- 在创建索引前检查字段是否存在
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'projects' AND column_name = 'created_by'
    ) THEN
        CREATE INDEX IF NOT EXISTS idx_projects_created_by ON projects(created_by);
        RAISE NOTICE '✓ 创建了 projects 的 created_by 相关索引';
    ELSE
        RAISE NOTICE '⊙ projects 表没有 created_by 字段，跳过相关索引';
    END IF;
END $$;
```

### 2. 智能表检查
```sql
-- 检查可选表是否存在
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_name = 'notebooks'
    ) THEN
        -- 创建索引...
        RAISE NOTICE '✓ 创建了 notebooks 表的索引';
    ELSE
        RAISE NOTICE '⊙ notebooks 表不存在，跳过';
    END IF;
END $$;
```

### 3. 友好的日志输出
```sql
-- 执行后的输出示例
NOTICE:  ⊙ projects 表没有 created_by 字段，跳过相关索引
NOTICE:  ⊙ tasks 表没有 created_by 字段，跳过相关索引
NOTICE:  ✓ 创建了 notebooks 表的索引
NOTICE:  ✓ 创建了 time_entries 表的索引
NOTICE:  ✓ 创建了 ai_conversations 表的索引
NOTICE:  ========================================
NOTICE:  ✓ 性能索引创建完成
NOTICE:  索引总数: 35
NOTICE:  ========================================
```

---

## 修复总结表

| 问题 | 错误字段/表 | 正确字段/表 | 位置 |
|------|------------|------------|------|
| 1 | `tasks.assigned_to` | `tasks.owner` | schema.sql:41 |
| 2 | `files` 表 | `attachments` 表 | schema.sql:116 |
| 3 | `attachments.created_by` | `attachments.uploaded_by` | schema.sql:125 |
| 4 | `time_entries.user_id` | 不存在（移除） | schema.sql:81 |
| 5 | `ai_conversations.project_id` | 不存在（可选检查） | migration:20250930 |

---

## 经验教训

### 1. 不要假设字段存在
❌ **错误做法**:
```sql
-- 直接创建索引，假设字段存在
CREATE INDEX idx_table_field ON table(field);
```

✅ **正确做法**:
```sql
-- 先检查字段是否存在
IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'table' AND column_name = 'field'
) THEN
    CREATE INDEX IF NOT EXISTS idx_table_field ON table(field);
END IF;
```

### 2. 优先查看实际表结构
在编写迁移前，务必：
1. 查看 `supabase/schema.sql` 中的表定义
2. 查看相关的迁移文件（`supabase/migrations/`）
3. 不要依赖文档或假设

### 3. 使用 IF NOT EXISTS
所有 `CREATE INDEX` 语句都应该使用 `IF NOT EXISTS`，避免重复执行迁移时报错：
```sql
CREATE INDEX IF NOT EXISTS idx_name ON table(column);
```

### 4. 提供友好的日志
使用 `RAISE NOTICE` 提供清晰的执行反馈：
```sql
RAISE NOTICE '✓ 创建了 XX 表的索引';
RAISE NOTICE '⊙ XX 表不存在，跳过';
```

---

## 验证方法

### 1. 检查表结构
```sql
-- 查看表的所有字段
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'your_table'
ORDER BY ordinal_position;
```

### 2. 检查现有索引
```sql
-- 查看表的所有索引
SELECT indexname, indexdef
FROM pg_indexes
WHERE tablename = 'your_table'
ORDER BY indexname;
```

### 3. 统计索引数量
```sql
-- 统计以 idx_ 开头的索引
SELECT COUNT(*)
FROM pg_indexes
WHERE schemaname = 'public'
AND indexname LIKE 'idx_%';
```

---

## 最终迁移文件

**文件名**: `20251007_performance_indexes_v2.sql`

**特点**:
- ✅ 安全：检查字段和表存在性
- ✅ 健壮：不会因缺少字段/表而失败
- ✅ 幂等：可重复执行
- ✅ 友好：清晰的日志输出
- ✅ 完整：覆盖所有核心表

**索引数量**: 预计创建 30-40 个索引（取决于数据库状态）

---

### 触发器迁移文件的问题 (1个)

#### 问题 6: tasks.deleted_at 和 subtasks.deleted_at 字段不存在

**错误信息**:
```
ERROR: 42703: column t.deleted_at does not exist
LINE 226:       AND t.deleted_at IS NULL
```

**原因**:
- `tasks` 和 `subtasks` 表使用**硬删除**（`ON DELETE CASCADE`）
- 这些表**没有** `deleted_at` 字段，不支持软删除
- 触发器函数中所有对 `deleted_at IS NULL` 的检查都会失败

**修复**:
```sql
-- ❌ 错误：检查不存在的 deleted_at 字段
UPDATE projects SET
  task_count = (
    SELECT COUNT(*)
    FROM tasks
    WHERE project_id = NEW.project_id
      AND deleted_at IS NULL  -- ❌ 字段不存在
  );

-- ✅ 正确：移除 deleted_at 检查（使用硬删除）
UPDATE projects SET
  task_count = (
    SELECT COUNT(*)
    FROM tasks
    WHERE project_id = NEW.project_id
      -- 硬删除：记录被删除时会自动从表中移除
  );
```

**影响范围**:
- `update_project_statistics()` 函数（3处）
- `update_task_statistics()` 函数（2处）
- 初始化数据的 UPDATE 语句（2处）
- 验证视图 `v_project_statistics`（1处）

**删除策略对比**:
| 表 | 删除策略 | deleted_at 字段 | 触发器影响 |
|---|---------|----------------|-----------|
| projects | CASCADE | ❌ 无 | 无需检查 |
| tasks | CASCADE | ❌ 无 | 无需检查 |
| subtasks | CASCADE | ❌ 无 | 无需检查 |
| time_entries | CASCADE | ❌ 无 | 无需检查 |

---

## 最终修复总结

### 修复统计

**索引迁移文件**: 5 个问题
1. ✅ tasks.assigned_to → tasks.owner
2. ✅ files 表 → attachments 表
3. ✅ attachments.created_by → attachments.uploaded_by
4. ✅ time_entries.user_id → 移除（不存在）
5. ✅ ai_conversations.project_id → 添加存在性检查

**触发器迁移文件**: 1 个问题
6. ✅ deleted_at 字段检查 → 全部移除（使用硬删除）

**总计**: 6 个问题全部修复 ✅

---

## 相关文档

- [Day 11 优化方案](./day11-backend-optimization-plan.md)
- [Day 11 API 文档](./day11-api-optimization-docs.md)
- [Day 11 总结](.serena/memories/day11_backend_optimization_summary.md)

---

**创建时间**: 2025-10-07
**最后更新**: 2025-10-07 22:00
**状态**: ✅ 已修复并验证
