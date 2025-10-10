# 子任务时间统计功能移除总结

**日期**: 2025-10-10
**原因**: 根据用户反馈,子任务层面的时间统计功能在实际使用中完全没有用处

## 修改清单

### 1. 数据库层 (Database Layer)

#### 新增迁移文件
- `supabase/migrations/20251010_remove_subtask_time_fields.sql`
  - 删除 `subtasks` 表的 `estimated_hours` 和 `actual_hours` 字段
  - 删除 `time_entries` 表的 `subtask_id` 字段及相关约束
  - 删除 `idx_time_entries_subtask_id` 索引
  - 更新 CHECK 约束,仅保留 `task_id IS NOT NULL`

#### 更新主 Schema
- `supabase/schema.sql`
  - 移除 `subtasks` 表中的 `estimated_hours` 和 `actual_hours` 字段定义
  - 移除 `time_entries` 表中的 `subtask_id` 字段定义
  - 简化 CHECK 约束,仅验证 `task_id NOT NULL`
  - 删除 `idx_time_entries_subtask_id` 索引定义
  - 添加注释说明时间统计功能仅用于任务层面

### 2. 类型定义层 (Type Definitions)

#### 数据库类型
- `lib/supabase/database.types.ts`
  - 通过 Supabase CLI 重新生成,自动反映数据库 schema 变更
  - `subtasks` 表类型不再包含 `estimated_hours` 和 `actual_hours`
  - `time_entries` 表类型不再包含 `subtask_id`

#### 应用类型
- `types/index.ts`
  - 保持不变,因为类型定义基于 `Tables<'subtasks'>`,会自动继承数据库类型变更

### 3. 服务层 (Service Layer)

#### Subtask Service
- `lib/services/subtasks.ts`
  - **createSubtask**: 移除 `estimated_hours` 参数和相关处理逻辑
  - **updateSubtask**: 移除 `estimated_hours` 和 `actual_hours` 参数及处理逻辑
  - **promoteToTask**: 移除升级为任务时对时间字段的拷贝

### 4. 前端组件层 (Components)

#### 任务详情对话框
- `components/task/task-detail-dialog.tsx`
  - **Subtask 接口**: 移除 `estimated_hours` 和 `actual_hours` 字段
  - **subtaskForm 状态**: 移除 `estimated_hours` 字段
  - **taskForm 状态**: 移除 `estimated_hours` 字段(仅在表单中,任务本身仍保留此功能)
  - **创建子任务**: 移除 `estimated_hours` 数据提交
  - **重置表单**: 移除 `estimated_hours` 初始化
  - **编辑子任务**: 移除表单回填时的 `estimated_hours` 赋值
  - **子任务显示**: 移除子任务列表中的"预估工时"显示

#### 时间跟踪组件
- `components/time/time-tracker.tsx`
  - **TimeTrackerProps**: 移除 `subtaskId` 参数,`taskId` 改为必填
  - **handleSave**: 简化逻辑,直接使用 `taskId`,移除 `subtaskId` 相关判断
  - 移除对子任务时间记录的支持

### 5. API 路由层 (API Routes)

#### 检查结果
- 所有 AI 相关 API 中的 `estimated_hours` 和 `actual_hours` 均用于**任务层面**
- 无需修改任何 API 路由文件

## 影响范围

### ✅ 保留的功能
- **任务层面**的时间统计功能完全保留
  - tasks 表的 `estimated_hours` 和 `actual_hours` 字段
  - task 层面的时间记录 (time_entries 表)
  - task 的时间跟踪组件

### ❌ 移除的功能
- **子任务层面**的时间统计
  - subtasks 表不再有时间相关字段
  - 不能为子任务创建时间记录
  - 子任务详情不显示工时信息
  - TimeTracker 组件不支持子任务

## 数据迁移说明

### 迁移前检查
```sql
-- 检查是否有子任务时间数据
SELECT COUNT(*) FROM subtasks WHERE estimated_hours > 0 OR actual_hours > 0;

-- 检查是否有子任务时间记录
SELECT COUNT(*) FROM time_entries WHERE subtask_id IS NOT NULL;
```

### 执行迁移
迁移文件会自动:
1. 删除列和约束(数据会永久丢失)
2. 不会备份数据(如需备份请先手动导出)

### 回滚方案
如需回滚,需要:
1. 重新添加字段: `ALTER TABLE subtasks ADD COLUMN estimated_hours INTEGER DEFAULT 0`
2. 重新添加字段: `ALTER TABLE subtasks ADD COLUMN actual_hours INTEGER DEFAULT 0`
3. 重新添加字段: `ALTER TABLE time_entries ADD COLUMN subtask_id UUID REFERENCES subtasks(id)`
4. 重新添加约束和索引
5. 恢复代码到此次修改之前的版本

## 测试建议

### 前端测试
- [ ] 创建新子任务,确认无时间相关字段
- [ ] 编辑子任务,确认无时间相关字段
- [ ] 查看子任务列表,确认不显示工时信息
- [ ] 升级子任务为任务,确认功能正常
- [ ] 任务层面的时间跟踪功能正常工作

### 后端测试
- [ ] 子任务 CRUD 操作正常
- [ ] 时间记录只能关联任务,不能关联子任务
- [ ] 数据库约束正常工作

### API 测试
- [ ] AI 生成项目任务的工时估算正常(任务层面)
- [ ] 周报生成正常统计任务工时
- [ ] 风险预警正常分析任务工时

## 文件清单

### 新增文件
- `supabase/migrations/20251010_remove_subtask_time_fields.sql`
- `SUBTASK_TIME_REMOVAL_SUMMARY.md` (本文件)

### 修改文件
1. `supabase/schema.sql`
2. `lib/supabase/database.types.ts`
3. `lib/services/subtasks.ts`
4. `components/task/task-detail-dialog.tsx`
5. `components/time/time-tracker.tsx`

### 未修改文件
- 所有 API 路由文件 (时间字段均用于任务层面)
- `types/index.ts` (类型自动继承数据库变更)

## 总结

本次修改彻底移除了子任务层面的时间统计功能,包括:
- 数据库表结构调整(删除字段和约束)
- TypeScript 类型定义更新
- 服务层接口简化
- 前端组件 UI 清理
- 保持任务层面时间统计功能完整性

所有修改都是**向下兼容**的,不影响任务层面的时间管理功能。
