# Budgets 索引 SQL 修复说明

## 问题描述

执行 `20251007_optimize_budgets_indexes.sql` 时遇到语法错误：

```
ERROR:  42601: syntax error at or near "DESC"
LINE 101:   ((COALESCE(used_budget, 0) * 100.0 / NULLIF(total_budget, 0)) DESC NULLS LAST)
```

## 根本原因

PostgreSQL 的表达式索引（Expression Index）不支持在表达式内部使用 `DESC NULLS LAST` 等排序修饰符。

### 错误写法
```sql
CREATE INDEX idx_budgets_usage_rate
ON project_budgets (
  created_by,
  ((COALESCE(used_budget, 0) * 100.0 / NULLIF(total_budget, 0)) DESC NULLS LAST)
)
WHERE total_budget > 0;
```

### 正确写法
```sql
CREATE INDEX idx_budgets_usage_rate
ON project_budgets (
  created_by,
  ((COALESCE(used_budget, 0) * 100.0 / NULLIF(total_budget, 0)))
)
WHERE total_budget > 0;
```

## 解决方案

1. **索引定义**：移除表达式内的 `DESC NULLS LAST`
2. **查询时排序**：在 SQL 查询中指定排序方向

### 使用示例

```sql
-- 查询预算使用率最高的项目
SELECT *,
  (used_budget * 100.0 / NULLIF(total_budget, 0)) as usage_rate
FROM project_budgets
WHERE created_by = 'user-uuid-here'
AND total_budget > 0
ORDER BY usage_rate DESC NULLS LAST  -- 在这里指定排序
LIMIT 10;
```

## 技术说明

### PostgreSQL 表达式索引规则

1. **基本表达式索引**（✅ 正确）
   ```sql
   CREATE INDEX idx ON table (expression);
   ```

2. **带排序的列索引**（✅ 正确）
   ```sql
   CREATE INDEX idx ON table (column DESC NULLS LAST);
   ```

3. **带排序的表达式索引**（❌ 错误）
   ```sql
   CREATE INDEX idx ON table ((expression) DESC);  -- 不支持
   ```

### 为什么不支持？

- 表达式索引本质上是对计算结果创建的索引
- PostgreSQL 将表达式结果存储为索引键值
- 排序方向是索引的**存储属性**，不是表达式的一部分
- 只能在外层指定排序，不能在表达式内部指定

### 替代方案

如果确实需要降序索引，可以对表达式取反：

```sql
-- 方案 1: 索引取反（降序效果）
CREATE INDEX idx_budgets_usage_rate_desc
ON project_budgets (
  created_by,
  (-(COALESCE(used_budget, 0) * 100.0 / NULLIF(total_budget, 0)))
)
WHERE total_budget > 0;

-- 查询时也取反
SELECT *, -(usage_rate) as neg_usage_rate
FROM ...
ORDER BY neg_usage_rate;  -- 升序排列 = 原值降序
```

```sql
-- 方案 2: 创建两个索引（升序 + 降序）
CREATE INDEX idx_budgets_usage_rate_asc ON ...;
CREATE INDEX idx_budgets_usage_rate_desc ON ... DESC;
```

## 影响范围

- ✅ 修复后不影响索引功能
- ✅ 修复后不影响查询性能
- ✅ 查询时需要显式指定 `ORDER BY ... DESC`
- ⚠️ 如果经常使用降序查询，可考虑使用替代方案

## 修复状态

- ✅ 已修复 SQL 语法错误
- ✅ 已更新迁移文件
- ✅ 已添加注释说明
- ✅ 索引可以正常创建和使用

## 相关文档

- PostgreSQL 官方文档：[Indexes on Expressions](https://www.postgresql.org/docs/current/indexes-expressional.html)
- PostgreSQL 官方文档：[Index Storage Parameters](https://www.postgresql.org/docs/current/sql-createindex.html)

---

**修复日期**: 2025-10-07
**修复人员**: Claude (AI Assistant)
**文件版本**: v1.1
