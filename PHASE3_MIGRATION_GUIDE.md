# 阶段三：数据库约束与清理 - 执行指南

## 📋 执行前检查清单

在执行阶段三脚本之前，请确认：

- ✅ **阶段一已完成**: 后端 API 和数据转换层已迁移
- ✅ **阶段二已完成**: 所有前端组件已迁移
- ✅ **数据迁移已完成**: 执行了以下脚本：
  - `20251021_migrate_owner_to_assigned_to.sql`
  - `20251021_fix_orphan_assignees.sql`
  - `20251021_fix_duplicate_owners.sql`
- ✅ **线上测试通过**: 所有核心功能在线上环境正常工作
- ✅ **数据库备份**: 已备份生产数据库

## 🚀 执行步骤

### 步骤 1: 添加任务负责人约束

**脚本**: `20251021_add_task_assignee_constraint.sql`

**功能**:
- 任务负责人必须是项目成员
- 子任务负责人必须是项目成员（通过父任务获取项目ID）

**执行方式**:
```sql
-- 在 Supabase SQL Editor 中执行
\i supabase/migrations/20251021_add_task_assignee_constraint.sql
```

**预期输出**:
```
NOTICE:  === 数据完整性验证 ===
NOTICE:  无效的任务负责人数量: 0
NOTICE:  无效的子任务负责人数量: 0
NOTICE:  ✅ 所有数据完整性检查通过！
```

**如果发现无效数据**:
- 查看警告信息，了解哪些任务/子任务的负责人不是项目成员
- 手动修复：将这些用户添加为项目成员，或将负责人设为 NULL
- 重新执行脚本

---

### 步骤 2: 添加单一 Owner 约束

**脚本**: `20251021_add_single_owner_constraint.sql`

**功能**:
- 每个项目必须有且仅有一个 owner
- 项目创建时自动将创建者设为 owner
- 不允许删除项目的唯一 owner

**执行方式**:
```sql
-- 在 Supabase SQL Editor 中执行
\i supabase/migrations/20251021_add_single_owner_constraint.sql
```

**预期输出**:
```
NOTICE:  === 项目 Owner 完整性验证 ===
NOTICE:  总项目数: 15
NOTICE:  没有 owner 的项目: 0
NOTICE:  有多个 owner 的项目: 0
NOTICE:  正常项目数: 15
NOTICE:  ✅ 所有项目都有且仅有一个 owner！
```

**如果发现异常项目**:
- **没有 owner**: 手动将创建者或合适的用户设为 owner
- **多个 owner**: 保留一个，将其他人降级为 admin

---

### 步骤 3: 删除废弃字段（⚠️ 不可逆操作）

**脚本**: `20251021_drop_deprecated_owner_fields.sql`

**⚠️ 重要警告**:
- 此操作会永久删除 `projects.owner`, `tasks.owner`, `subtasks.owner` 字段
- 删除后无法恢复这些字段中的数据
- 请确保已充分测试，且所有代码不再依赖这些字段

**执行前最后确认**:
1. 前端代码已全部迁移到使用 `assigned_to`
2. 后端 API 已全部迁移到使用 `project_members`
3. 线上环境已运行至少 1 周无异常
4. 数据库已完整备份

**执行方式**:
```sql
-- 在 Supabase SQL Editor 中执行
\i supabase/migrations/20251021_drop_deprecated_owner_fields.sql
```

**预期输出**:
```
NOTICE:  === 开始删除前验证 ===
NOTICE:  任务表中还有 owner 值的记录数: 0
NOTICE:  项目表中还有 owner 值的记录数: 0
NOTICE:  === 验证完成 ===
NOTICE:  ✅ 已删除 tasks.owner 字段
NOTICE:  ✅ 已删除 projects.owner 字段
NOTICE:  ✅ 已删除 subtasks.owner 字段
NOTICE:  === 删除后验证 ===
NOTICE:  ✅ tasks.owner 字段已成功删除
NOTICE:  ✅ projects.owner 字段已成功删除
NOTICE:  ✅ subtasks.owner 字段已成功删除
NOTICE:  🎉 废弃字段删除完成！用户关系系统迁移已全部完成！
```

---

## 🔍 执行后验证

### 1. 功能测试

**任务负责人约束测试**:
```sql
-- 测试：尝试将不是项目成员的用户设为任务负责人（应失败）
UPDATE tasks
SET assigned_to = '00000000-0000-0000-0000-000000000001'::UUID
WHERE id = 'some-task-id';

-- 预期错误: 任务负责人必须是项目成员
```

**单一 Owner 约束测试**:
```sql
-- 测试：尝试为项目添加第二个 owner（应失败）
INSERT INTO project_members (project_id, user_id, role, created_by)
VALUES ('some-project-id', 'some-user-id', 'owner', 'some-user-id');

-- 预期错误: 项目已有 owner，每个项目只能有一个 owner
```

**自动设置 Owner 测试**:
```sql
-- 测试：创建新项目，验证是否自动添加 owner
INSERT INTO projects (name, description, created_by)
VALUES ('测试项目', '测试自动设置 owner', auth.uid());

-- 验证: 查询 project_members 表，应该自动有一条 owner 记录
SELECT * FROM project_members
WHERE project_id = (SELECT id FROM projects WHERE name = '测试项目' ORDER BY created_at DESC LIMIT 1);
```

### 2. 数据完整性检查

```sql
-- 检查所有项目都有 owner
SELECT p.id, p.name, COUNT(pm.id) as owner_count
FROM projects p
LEFT JOIN project_members pm ON p.id = pm.project_id AND pm.role = 'owner'
GROUP BY p.id, p.name
HAVING COUNT(pm.id) != 1;
-- 应返回 0 条记录

-- 检查所有任务的负责人都是项目成员
SELECT t.id, t.name, t.assigned_to, t.project_id
FROM tasks t
WHERE t.assigned_to IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM project_members pm
    WHERE pm.project_id = t.project_id
      AND pm.user_id = t.assigned_to
  );
-- 应返回 0 条记录

-- 检查废弃字段是否已删除
SELECT column_name
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('projects', 'tasks', 'subtasks')
  AND column_name = 'owner';
-- 应返回 0 条记录
```

---

## 🎯 迁移完成标志

当以下所有条件都满足时，迁移正式完成：

- ✅ 任务负责人约束已生效
- ✅ 单一 Owner 约束已生效
- ✅ 废弃字段已删除
- ✅ 所有数据完整性检查通过
- ✅ 线上功能测试全部通过
- ✅ TypeScript 类型定义已更新

---

## 🔄 回滚方案（仅适用于未删除字段前）

如果在删除废弃字段**之前**发现问题，可以回滚约束：

```sql
-- 1. 删除任务负责人约束
DROP TRIGGER IF EXISTS validate_task_assignee ON tasks;
DROP TRIGGER IF EXISTS validate_subtask_assignee ON subtasks;
DROP FUNCTION IF EXISTS check_task_assignee_is_project_member();
DROP FUNCTION IF EXISTS check_subtask_assignee_is_project_member();

-- 2. 删除单一 Owner 约束
DROP TRIGGER IF EXISTS validate_single_owner ON project_members;
DROP TRIGGER IF EXISTS auto_set_project_owner ON projects;
DROP FUNCTION IF EXISTS check_single_project_owner();
DROP FUNCTION IF EXISTS ensure_project_has_owner();
```

⚠️ **注意**: 一旦执行了废弃字段删除脚本，就无法完全回滚了！

---

## 📞 支持与反馈

如果执行过程中遇到问题：

1. **检查错误消息**: SQL 脚本会输出详细的错误信息和建议
2. **查看日志**: 检查 Supabase 日志中的 NOTICE 和 WARNING 消息
3. **数据验证**: 运行完整性检查 SQL 语句
4. **联系支持**: 提供错误消息和执行步骤

---

**最后更新**: 2025-10-21
**迁移版本**: v3.0
**负责人**: 项目开发团队
