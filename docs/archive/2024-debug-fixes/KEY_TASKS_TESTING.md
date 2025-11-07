# 关键任务显示修复 - 测试指南

## 修复总结

### 修复的问题
看板视图页面左下角模块（ProjectInfoCard）现在可以正确显示2个关键任务。

### 修复内容
1. **API 层** - ✅ 已正确返回 `key_tasks` 字段
2. **数据获取** - ✅ `useProjectDashboard` hook 正确解析和转换关键任务
3. **页面数据传递** - ✅ 修复了看板页面的数据源问题
4. **关键任务切换** - ✅ 修复了 `UnifiedTaskCard` 接口不匹配问题
5. **状态管理** - ✅ `kanban-project-store` 正确处理关键任务
6. **UI 显示** - ✅ 保持2个坑位的UI布局

### 关键修复点
- **文件**: `app/(dashboard)/kanban/page.tsx` (第64行)
  - 修改：从 store 读取改为直接使用 `useProjectDashboard` 返回的 `keyTasks`
- **文件**: `components/task/unified-task-card.tsx` (第43, 203行)
  - 修改：`onToggleKeyTask` 接口从 `() => void` 改为 `(taskId: string) => void`
  - 修改：调用时传递 `task.id` 参数

## 测试步骤

### 1. 手动测试 - 设置2个关键任务
1. 访问看板视图页面：`/kanban?projectId=[your-project-id]`
2. 在任务看板中，找到一个任务，点击右上角的图钉按钮 📌
   - 按钮变为蓝色实心，表示已标记为关键任务
3. 再找到另一个任务，点击其图钉按钮
   - 应该看到第二个任务也变为蓝色实心
4. 查看页面左上角（ProjectInfoCard）的关键任务区域
   - **验证**：应该看到2个坑位都显示任务名称（不再是"待设定"）

### 2. 手动测试 - 取消关键任务标记
1. 在任务卡片上，再次点击已标记任务的图钉按钮
   - 按钮变为灰色空心，表示已取消标记
2. 查看 ProjectInfoCard
   - **验证**：对应坑位变为"待设定"状态

### 3. 手动测试 - 限制验证
1. 标记2个任务为关键任务
2. 尝试标记第3个任务
   - **验证**：系统应显示错误提示"关键任务已达上限"
   - **验证**：第3个任务的按钮不发生变化

### 4. 页面测试 - `/test-okr`
访问专用测试页面：`/test-okr`
- 验证关键任务交互功能
- 验证页面刷新后状态保持

## 数据流说明

```
用户点击图钉按钮
  ↓
UnifiedTaskCard.onToggleKeyTask(task.id)
  ↓
UnifiedKanbanCard.onToggleKeyTask(task.id)
  ↓
droppable-column.onToggleKeyTask(task.id)
  ↓
KanbanBoard.handleToggleKeyTask(task.id)
  ↓
1. 乐观更新 UI（setProjectDetails）
2. PATCH /api/projects/{id} { key_tasks: [...] }
3. 成功后刷新数据（reload）
  ↓
useProjectDashboard 重新获取数据
  ↓
keyTasks 数组更新
  ↓
ProjectInfoCard 显示2个任务
```

## 调试信息

如果仍有问题，请检查：
1. 数据库是否有 `key_tasks` 字段：`SELECT column_name FROM information_schema.columns WHERE table_name='projects' AND column_name='key_tasks';`
2. 浏览器控制台是否有错误日志
3. 网络请求是否成功（检查 PATCH /api/projects/{id}）

## 成功标志
- ✅ 能设置2个关键任务
- ✅ 看板页面左上角正确显示2个任务
- ✅ 取消标记功能正常
- ✅ 数量限制（最多2个）有效
- ✅ 页面刷新后状态保持
