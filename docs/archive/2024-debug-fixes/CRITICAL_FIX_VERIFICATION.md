# 关键任务"顶替"问题 - 修复验证指南

## 问题症状
标记第二个关键任务时，第一个任务被取消（或显示异常），导致只能显示1个关键任务而不是2个。

## 根本原因
数据源不同步：
- 看板页面使用 `useProjectDashboard` 返回的最新数据 `data.keyTasks`
- 看板组件 `KanbanBoard` 使用 store 中的过期数据 `projectDetails?.key_tasks`
- 当页面刷新或重新获取数据时，两个数据源不同步，导致显示异常

## 修复方案
**数据源统一**：
1. `KanbanBoard` 组件现在接收完整的项目数据作为 props
2. 关键任务ID列表从 props 读取，保证与页面数据源一致
3. 乐观更新和UI渲染都使用相同的最新数据

## 修复内容

### 文件修改列表
1. **`app/(dashboard)/kanban/page.tsx`**
   - 向 `DynamicKanbanBoard` 传递 `project`、`tasks`、`keyTaskIds` props
   - 类型断言处理 `(project as any).key_tasks`

2. **`components/kanban/KanbanBoard.tsx`**
   - 新增 `KanbanBoardProps` 接口
   - 修改组件接收 props 数据
   - 修改 `currentKeyTaskIds` 使用 props 而非 store
   - 修改 UI 渲染使用 props 数据

## 测试验证步骤

### 方法1：完整功能测试
1. 访问：`/kanban?projectId=[your-project-id]`
2. 查看左上角 ProjectInfoCard 的调试信息（开发环境）
   ```
   关键任务调试: ["任务1", "任务2"]
   长度: 2
   索引0: 任务1
   索引1: 任务2
   ```
3. 点击第一个任务的图钉按钮 → 标记为关键任务
   - 观察：调试信息长度变为1，索引0为"待设定"
4. 点击第二个任务的图钉按钮 → 标记为关键任务
   - **验证成功**：调试信息显示 `["任务2", "任务1"]` 或类似，长度为2
   - **验证成功**：ProjectInfoCard 显示2个坑位都有任务名称
5. 点击第三个任务尝试标记
   - **验证成功**：系统提示"关键任务已达上限"

### 方法2：控制台日志验证
1. 打开浏览器开发者工具 → Console
2. 进行关键任务操作
3. 查看日志：
   ```
   【看板调试】当前关键任务ID列表: ["task-id-1"]
   【看板调试】更新关键任务: ["task-id-1", "task-id-2"]
   【关键任务调试】key_tasks数组: ["task-id-1", "task-id-2"]
   【关键任务调试】转换后名称: ["任务1", "任务2"]
   ```
4. 确认 `key_tasks` 数组包含2个ID，转换后名称数组也包含2个名称

### 方法3：API层面验证
1. 标记2个关键任务
2. 查看网络请求：
   - PATCH `/api/projects/{id}`
   - 请求体：`{ key_tasks: ["task-id-1", "task-id-2"] }`
   - 响应状态：200 OK
3. 查看 API 返回数据中的 `key_tasks` 字段包含2个ID

## 成功标准

✅ **基本功能**
- [ ] 能标记2个任务为关键任务
- [ ] ProjectInfoCard 显示2个任务名称
- [ ] 控制台日志显示正确的2个ID

✅ **高级功能**
- [ ] 取消标记后对应坑位变为"待设定"
- [ ] 标记第3个任务时被拒绝
- [ ] 页面刷新后状态保持

✅ **性能**
- [ ] 操作响应及时（乐观更新）
- [ ] 没有JavaScript错误

## 故障排除

### 如果仍然只显示1个任务：
1. 检查浏览器控制台是否有错误
2. 确认 key_tasks 数组是否真的包含2个ID
3. 清除浏览器缓存并刷新
4. 检查网络请求是否成功

### 如果出现TypeError：
1. 确认构建成功：`npm run build`
2. 检查类型断言：` (project as any).key_tasks `

### 如果数据不同步：
1. 检查页面是否正确传递 props 到 KanbanBoard
2. 检查 KanbanBoard 是否正确接收 props
3. 检查控制台日志确认数据流

## 相关文件
- `KEY_TASKS_TESTING.md` - 详细测试指南
- `openspec/changes/fix-kanban-key-tasks-display/` - 完整的提案和实施记录

---

**重要**：这次修复解决了数据源同步问题。如果问题仍然存在，请检查控制台日志获取更多信息。
