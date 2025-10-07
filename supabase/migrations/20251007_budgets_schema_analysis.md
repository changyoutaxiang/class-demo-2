# Project_Budgets 表结构分析

## 当前表结构

根据 `20250922120000_create_project_budgets_table.sql`，实际的表结构为：

```sql
CREATE TABLE project_budgets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL,
    total_budget DECIMAL(15,2) DEFAULT 0,
    actual_cost DECIMAL(15,2) DEFAULT 0,
    currency VARCHAR(10) DEFAULT 'CNY',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- 外键约束: 一对一关系
    CONSTRAINT project_budgets_project_id_fkey
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,

    -- 每个项目只有一个预算记录
    CONSTRAINT project_budgets_project_id_unique UNIQUE (project_id)
);
```

## 缺失的字段

Day 13 优化代码中假设存在以下字段，但实际**不存在**：

1. ❌ `created_by` - 用户ID（通过 projects 表关联）
2. ❌ `budget_id` - 预算编号（如 BUD-202501-001）
3. ❌ `budget_name` - 预算名称
4. ❌ `status` - 预算状态（draft, active, closed 等）
5. ❌ `used_budget` - 已使用预算
6. ❌ `notes` - 备注
7. ❌ `start_date` - 开始日期
8. ❌ `end_date` - 结束日期

## 关键差异

### 原始设计
- **简单预算模型**: 只记录总预算和实际成本
- **一对一关系**: 每个项目只有一个预算记录
- **通过项目管理权限**: 没有独立的 created_by 字段
- **最小化字段**: 只有核心的金额字段

### Day 13 假设的设计
- **复杂预算模型**: 预算编号、名称、状态等
- **独立权限管理**: 有 created_by 字段
- **多状态管理**: draft, active, closed 等
- **时间范围**: 开始和结束日期
- **全文搜索**: 名称和备注搜索

## 解决方案选项

### 选项 1: 使用现有结构（推荐）
**优点**:
- 不需要迁移
- 保持简单设计
- 符合当前业务逻辑

**需要调整**:
- 索引优化适配现有字段
- API 代码使用现有字段
- 通过 projects 表管理权限

### 选项 2: 扩展表结构
**优点**:
- 支持更复杂的预算管理
- 独立的权限控制
- 更丰富的查询能力

**缺点**:
- 需要数据迁移
- 可能破坏现有功能
- 增加复杂度

## 推荐方案

**采用选项 1 - 使用现有结构**

### 索引策略
1. 项目ID索引（已存在）
2. 金额排序索引
3. 时间查询索引
4. 表达式索引（使用率、剩余金额等）

### API 查询模式
```typescript
// 获取用户的所有预算
SELECT pb.*
FROM project_budgets pb
INNER JOIN projects p ON pb.project_id = p.id
WHERE p.created_by = 'user-uuid'
ORDER BY pb.updated_at DESC;

// 获取特定项目预算
SELECT * FROM project_budgets
WHERE project_id = 'project-uuid';
```

### RLS 策略调整（如需）
当前策略为 `FOR ALL USING (true)`，如果需要严格权限控制，可以修改为：

```sql
CREATE POLICY "project_budgets_policy" ON project_budgets
FOR ALL USING (
  project_id IN (
    SELECT id FROM projects WHERE created_by = auth.uid()
  )
);
```

## 实施计划

1. ✅ 创建 v2 版本的索引优化（适配现有结构）
2. ⏳ 更新 API 代码（使用现有字段）
3. ⏳ 更新文档说明实际表结构
4. ⏳ 可选：评估是否需要扩展表结构

## 相关文件

- 原始表创建: `20250922120000_create_project_budgets_table.sql`
- 索引优化 v2: `20251007_optimize_budgets_indexes_v2.sql`
- 原始 API: `app/api/budgets/route.ts`

---

**分析日期**: 2025-10-07
**状态**: 已识别问题，提供解决方案
