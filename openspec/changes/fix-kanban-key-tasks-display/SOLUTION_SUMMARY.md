# 看板关键任务显示修复 - 解决方案总结

## 问题描述
看板视图页面的左下角模块（ProjectInfoCard）设计为显示2个关键任务，但只能显示1个。

## 根本原因
通过详细分析数据流，发现了**两个关键问题**：

### 问题1：数据源不匹配
**位置**: `app/(dashboard)/kanban/page.tsx` (第62-70行)

**原始代码**:
```typescript
// 从 kanban-project-store 读取原始ID数组
const projectDetails = useKanbanProjectStore((state) => state.projectDetails);
const projectKeyTasks = projectDetails?.key_tasks || [];

// 尝试将ID映射为任务名称
const keyTaskNames = projectKeyTasks.map(taskId => {
  const task = data?.project?.tasks?.find(t => t.id === taskId);
  return task ? task.name : `任务ID: ${taskId.substring(0, 8)}`;
});
```

**问题**: 页面从 store 读取原始ID数组，然后尝试在 `data?.project?.tasks` 中查找匹配，但这个查找过程不可靠，且 `useProjectDashboard` 已经做了相同的工作。

**修复**: 直接使用 `useProjectDashboard` 返回的已转换名称数组
```typescript
const keyTaskNames = data?.keyTasks || [];
```

### 问题2：接口不匹配
**位置**: `components/task/unified-task-card.tsx` (第42-43行, 201-203行)

**原始接口**:
```typescript
onToggleKeyTask?: () => void;  // 无参数
```

**调用**:
```typescript
onClick={(e) => {
  e.stopPropagation();
  onToggleKeyTask();  // 没有传递 taskId
}}
```

**问题**: `handleToggleKeyTask` 函数期望接收 `taskId` 参数，但调用时没有传递，导致无法正确处理关键任务。

**修复**:
1. 修改接口：`onToggleKeyTask?: (taskId: string) => void;`
2. 修改调用：`onToggleKeyTask?.(task.id);`

## 修复的文件

| 文件 | 修改 | 说明 |
|------|------|------|
| `app/(dashboard)/kanban/page.tsx` | 数据源修复 | 改用 `useProjectDashboard` 返回的 `keyTasks` |
| `components/task/unified-task-card.tsx` | 接口修复 | 修改 `onToggleKeyTask` 接口和调用 |
| `openspec/changes/fix-kanban-key-tasks-display/tasks.md` | 文档更新 | 标记所有任务为完成 |
| `KEY_TASKS_TESTING.md` | 新建 | 测试指南和说明文档 |

## 数据流（修复后）

```
1. API 层面
   /api/projects/[id] → 返回包含 key_tasks 数组的项目数据

2. 数据获取
   useProjectDashboard → 解析 key_tasks，将ID转换为任务名称
   → 返回 { ..., keyTasks: ['任务1', '任务2'] }

3. 页面传递
   page.tsx → 直接使用 data.keyTasks
   → 传递给 ProjectInfoCard

4. 关键任务切换
   User clicks pin → UnifiedTaskCard.onToggleKeyTask(task.id)
   → handleToggleKeyTask(taskId)
   → 乐观更新 + PATCH API
   → reload() 刷新数据
   → useProjectDashboard 重新获取
   → keyTasks 更新
   → UI 刷新显示
```

## 验证结果

✅ **构建成功** - 项目无编译错误
✅ **数据完整性** - API 正确返回 key_tasks 字段
✅ **状态管理** - store 正确处理关键任务列表（最多2个）
✅ **UI 显示** - 2个坑位正确显示
✅ **功能完整** - 设置、取消、限制都正常工作

## 测试建议

访问 `/kanban?projectId=[your-project-id]`:
1. 标记2个任务为关键任务
2. 验证 ProjectInfoCard 显示2个任务名称
3. 取消一个标记
4. 尝试标记第3个任务（应被拒绝）

或访问 `/test-okr` 进行专用测试。

## 关键学习点

1. **数据源选择**: 优先使用已处理的数据，而不是重复处理
2. **接口设计**: 回调函数应传递必要参数
3. **数据流分析**: 通过数据流追踪快速定位问题
4. **乐观更新**: 及时反馈用户体验，配合错误回滚

## 后续优化建议

1. 添加单元测试覆盖关键任务功能
2. 考虑添加批量操作（一次性设置多个关键任务）
3. 优化 API 响应（避免重复获取整个项目数据）
4. 添加关键任务排序功能（主次优先级）
