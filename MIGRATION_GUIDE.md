# 用户关系系统迁移指南

## 🎯 迁移目标

将项目从旧的 `owner` VARCHAR 字段迁移到新的 `project_members` 和 `assigned_to` UUID 字段系统。

## 📋 迁移步骤

### 第一步: 执行 SQL 数据迁移

1. **添加 `assigned_to` 字段** (已完成)
   ```bash
   # 该 SQL 已执行
   # supabase/migrations/EXECUTE_ME_add_assigned_to.sql
   ```

2. **补充缺失的 project_members** (已完成)
   ```bash
   # 该 SQL 已执行
   # supabase/migrations/EXECUTE_ME_fix_missing_project_members.sql
   ```

3. **迁移 tasks.owner → tasks.assigned_to** (已执行 ✅)
   ```bash
   # 在 Supabase SQL Editor 中执行:
   # supabase/migrations/20251021_migrate_owner_to_assigned_to.sql
   ```

4. **修复孤立的任务负责人** (需要执行 ⚠️)
   ```bash
   # 在 Supabase SQL Editor 中执行:
   # supabase/migrations/20251021_fix_orphan_assignees.sql
   ```

   **说明**: 迁移发现有1个任务的负责人不是项目成员,此脚本会自动将其添加为成员。

5. **修复重复的项目 owner** (需要执行 ⚠️)
   ```bash
   # 在 Supabase SQL Editor 中执行:
   # supabase/migrations/20251021_fix_duplicate_owners.sql
   ```

   **说明**: 发现项目 "Deep heal 深度疗愈" 有2个 owner,此脚本会自动保留创建者,其他降级为 admin。

### 第二步: 前端代码迁移 (已完成)

#### 已修改的文件:

1. **项目 API** (`app/api/projects/route.ts`)
   - ✅ 添加 `project_members` 关联查询
   - ✅ 移除 `owner` 字段查询
   - ✅ 添加 `owner_profile` 字段构建逻辑

2. **项目数据转换器** (`components/projects/project-card-neo/transformers.ts`)
   - ✅ 使用 `owner_profile` 替代 `project.owner`

3. **任务适配器** (`lib/adapters/task-adapter.ts`)
   - ✅ 使用 `assigned_to` 替代 `task.owner`

#### 待修改的文件 (需要手动处理):

由于代码中使用 `task.owner` 的地方较多,且涉及复杂的业务逻辑,建议手动逐个替换:

1. **看板组件**:
   - `components/kanban/KanbanBoard.tsx` (第435行)
   - `components/kanban/kanban-card.tsx` (第218, 221, 291行)
   - `components/kanban/unified-kanban-card.tsx` (第117行)

2. **任务详情组件**:
   - `components/task/task-detail/TaskDisplayView.tsx` (第36, 38行)
   - `components/task/task-detail/SubtaskItem.tsx` (第148, 151行)
   - `components/task/task-detail/SubtaskForm.tsx` (第68行)

3. **任务管理 Hooks**:
   - `components/task/hooks/useTaskDetail.ts` (第126行)
   - `components/task/hooks/useSubtaskManagement.ts` (第219行)

4. **AI Planner 组件**:
   - `components/ai/planner/TaskList.tsx` (第100, 104行)
   - `components/ai/planner/PreviewPanel.tsx` (第113行)

### 第三步: 替换指南

#### 模式 1: 任务负责人显示

```typescript
// ❌ 旧代码
<span>{task.owner}</span>

// ✅ 新代码
// 如果 API 已返回 assignee 对象:
<span>{task.assignee?.name || task.assignee?.email}</span>

// 如果只有 assigned_to UUID:
<span>{users.find(u => u.id === task.assigned_to)?.email}</span>
```

#### 模式 2: 任务负责人选择器

```typescript
// ❌ 旧代码
assignedTo={task.owner || task.user_id}
onChange={(userId) => onQuickUpdate?.({ owner: userId })}

// ✅ 新代码
assignedTo={task.assigned_to || task.user_id}
onChange={(userId) => onQuickUpdate?.({ assigned_to: userId })}
```

#### 模式 3: 任务数据传递

```typescript
// ❌ 旧代码
owner: task.owner || ""

// ✅ 新代码
assigned_to: task.assigned_to || null
```

#### 模式 4: React.memo 比较

```typescript
// ❌ 旧代码
prevProps.task.owner === nextProps.task.owner

// ✅ 新代码
prevProps.task.assigned_to === nextProps.task.assigned_to
```

### 第四步: 数据库约束 (待添加)

执行以下 SQL 添加数据库约束:

```sql
-- 1. 任务负责人必须是项目成员
ALTER TABLE tasks
ADD CONSTRAINT tasks_assignee_is_project_member
CHECK (
  assigned_to IS NULL OR
  EXISTS (
    SELECT 1 FROM project_members
    WHERE project_id = tasks.project_id
    AND user_id = tasks.assigned_to
  )
);

-- 2. 项目必须有且仅有一个 owner (触发器)
CREATE OR REPLACE FUNCTION check_project_owner_count()
RETURNS TRIGGER AS $$
BEGIN
  IF (SELECT COUNT(*) FROM project_members
      WHERE project_id = NEW.project_id AND role = 'owner') != 1 THEN
    RAISE EXCEPTION 'Project must have exactly one owner';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_single_owner
AFTER INSERT OR UPDATE OR DELETE ON project_members
FOR EACH ROW
EXECUTE FUNCTION check_project_owner_count();
```

### 第五步: 清理废弃字段 (最后执行)

**警告**: 只有在确认所有前端代码迁移完成并测试通过后才执行!

```sql
-- 删除 projects.owner
ALTER TABLE projects DROP COLUMN IF EXISTS owner;

-- 删除 tasks.owner
ALTER TABLE tasks DROP COLUMN IF EXISTS owner;

-- 删除 subtasks.owner (如果存在)
ALTER TABLE subtasks DROP COLUMN IF EXISTS owner;
```

## ✅ 验证清单

- [ ] 项目卡片显示项目负责人正确
- [ ] 任务卡片显示任务负责人正确
- [ ] 任务负责人选择器只显示项目成员
- [ ] 修改任务负责人成功保存
- [ ] 子任务负责人显示正确
- [ ] AI Planner 生成的任务负责人正确
- [ ] 所有页面无控制台错误
- [ ] 数据库约束测试通过

## 📊 影响范围

- **API 修改**: 1个文件
- **组件修改**: 11个文件
- **数据库迁移**: 3个 SQL 脚本
- **总代码变更**: ~50 处

## 🚨 注意事项

1. **数据备份**: 执行 SQL 迁移前务必备份数据库
2. **渐进迁移**: 建议先迁移后端,再迁移前端,最后清理字段
3. **测试优先**: 每个阶段完成后进行充分测试
4. **回滚准备**: 保留旧字段直到完全确认无问题

## 📝 相关文档

- [用户关系系统架构梳理](./docs/用户关系系统架构梳理.md)
- [项目成员修复说明](./docs/人员协作系统-总指南.md)

---

**创建时间**: 2025-10-21
**维护者**: Claude Code
