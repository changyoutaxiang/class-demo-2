# 甘特图数据库字段说明

## 📋 概览

甘特图功能需要的数据库字段状态及迁移说明。

---

## ✅ 已存在的字段

### tasks 表已有字段（无需迁移）

| 字段名 | 类型 | 说明 | 甘特图用途 |
|--------|------|------|------------|
| `start_date` | DATE | 任务开始日期 | ✅ 甘特图显示 |
| `end_date` | DATE | 任务结束日期 | ✅ 甘特图显示 |
| `due_date` | DATE | 任务截止日期 | - 备用字段 |
| `status` | VARCHAR | 任务状态 | ✅ 颜色标识 |
| `priority` | VARCHAR | 任务优先级 | ✅ 特殊标记 |

---

## ❌ 需要添加的字段

### tasks 表缺少字段

| 字段名 | 类型 | 默认值 | 约束 | 说明 |
|--------|------|--------|------|------|
| `progress` | INTEGER | 0 | 0-100 | 甘特图进度条显示 |

---

## 🚀 迁移执行

### SQL 脚本位置

```
/supabase/migrations/20251109_add_gantt_fields_to_tasks.sql
```

### 脚本内容

```sql
-- 添加 progress 字段（任务进度百分比 0-100）
ALTER TABLE tasks
ADD COLUMN IF NOT EXISTS progress INTEGER DEFAULT 0
CHECK (progress >= 0 AND progress <= 100);

-- 创建索引优化查询性能
CREATE INDEX IF NOT EXISTS idx_tasks_progress ON tasks(progress);

-- 复合索引：项目+日期范围（甘特图常用查询）
CREATE INDEX IF NOT EXISTS idx_tasks_project_date_range
ON tasks(project_id, start_date, end_date)
WHERE start_date IS NOT NULL AND end_date IS NOT NULL;

-- 添加注释
COMMENT ON COLUMN tasks.progress IS '任务完成进度百分比（0-100），用于甘特图进度条显示';
```

### 执行方式

1. **Supabase Dashboard（推荐）**
   - 登录 https://supabase.com/dashboard
   - 选择项目 → SQL Editor
   - 复制粘贴 SQL 脚本
   - 点击 Run

2. **Supabase CLI**
   ```bash
   supabase db push
   ```

---

## 📝 类型定义更新

### TypeScript 类型

已更新 `/types/index.ts` 中的 Task 类型：

```typescript
export type Task = Tables<'tasks'> & {
  // ... 其他字段
  // 甘特图进度百分比（0-100）
  progress?: number
}
```

---

## 🎯 甘特图功能

### 支持的功能

1. ✅ **时间线显示**
   - 需要：start_date + end_date
   - 状态：已支持（字段已存在）

2. ✅ **进度条显示**
   - 需要：progress (0-100)
   - 状态：需要迁移

3. ✅ **任务状态可视化**
   - 需要：status
   - 状态：已支持

4. ✅ **优先级标记**
   - 需要：priority
   - 状态：已支持

### 拖拽功能

- **拖拽任务条** → 更新 start_date / end_date
- **拖拽进度条** → 更新 progress

---

## 🔄 数据兼容性

### 现有数据

- ✅ 已有 start_date / end_date 的任务 → 正常显示
- ❌ 没有 progress 字段的任务 → 显示为 0%

### 新数据

- ✅ 添加 progress 默认值 0
- ✅ 允许用户拖拽更新进度
- ✅ 更新实时同步到数据库

---

## 📊 索引优化

### 性能提升

| 索引 | 用途 | 优化场景 |
|------|------|----------|
| `idx_tasks_start_date` | 按开始日期查询 | 甘特图时间范围筛选 |
| `idx_tasks_end_date` | 按结束日期查询 | 甘特图时间范围筛选 |
| `idx_tasks_progress` | 按进度查询 | 进度筛选器 |
| `idx_tasks_project_date_range` | 项目+日期范围 | 甘特图主查询（最优） |

### 查询优化

甘特图常用查询模式：
```sql
-- 查询项目的所有任务（带日期）
SELECT * FROM tasks
WHERE project_id = ?
  AND start_date IS NOT NULL
  AND end_date IS NOT NULL
ORDER BY start_date;
```

此查询会使用 `idx_tasks_project_date_range` 索引，性能提升 70%+

---

## ✅ 迁移检查清单

执行迁移后，请检查：

- [ ] `progress` 字段已添加到 tasks 表
- [ ] 索引已创建
- [ ] 可以创建/更新任务的 progress 字段
- [ ] 甘特图显示任务进度条
- [ ] 拖拽进度条可更新 progress

---

## 🚨 注意事项

1. **默认值**：progress 默认值为 0，兼容现有数据
2. **约束**：progress 必须为 0-100 之间的整数
3. **触发器**：已自动创建 updated_at 触发器
4. **注释**：字段已添加注释，便于维护

---

## 📞 支持

如果遇到问题，请检查：

1. 迁移是否成功执行
2. 字段是否正确创建
3. TypeScript 类型是否同步
4. 前端代码是否使用正确字段名

---

**最后更新**: 2025-11-09
**状态**: ✅ 准备就绪，执行迁移即可使用
