# 关键任务系统 - 完整问题排查

## 1. 数据库层面
- [ ] 执行 SQL 添加字段：
  ```sql
  ALTER TABLE projects
  ADD COLUMN IF NOT EXISTS key_tasks UUID[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS key_task VARCHAR(200);
  ```
- [ ] 验证字段存在：
  ```sql
  SELECT column_name, data_type FROM information_schema.columns
  WHERE table_name = 'projects' AND column_name LIKE '%key%';
  ```

## 2. API GET 测试
- [ ] 返回数据中是否包含 `key_tasks` 字段？
- [ ] 字段值是否为数组格式？
- [ ] 如果为 null 或 undefined，前端会报错

## 3. API PATCH 测试
- [ ] 发送 `{ key_tasks: ['task-id-1', 'task-id-2'] }` 是否成功？
- [ ] 返回状态码是否为 200？
- [ ] 数据库中是否真正更新？

## 4. 前端数据流
- [ ] useProjectDashboard.ts 是否正确解析 `project.key_tasks`？
- [ ] kanban-project-store.ts 中的 `projectDetails.key_tasks` 是否有值？
- [ ] KanbanBoard.tsx 传递给子组件的 `keyTaskIds` 是否正确？

## 5. UI 显示
- [ ] 任务卡片的图钉按钮是否接收 `isKeyTask={true}`？
- [ ] 是否显示蓝色填充效果？
- [ ] 悬停时是否显示文字提示？

## 6. 数据流完整链路
```
用户点击图钉
  ↓
handleToggleKeyTask
  ↓
setProjectDetails({ key_tasks: [...] })  // 乐观更新
  ↓
PATCH /api/projects/{id}
  body: { key_tasks: [...] }
  ↓
数据库更新 key_tasks 字段
  ↓
GET /api/projects/{id}
  返回包含 key_tasks 的数据
  ↓
useProjectDashboard 解析 project.key_tasks
  ↓
传递给 KanbanBoard
  ↓
传递给 UnifiedKanbanCard
  ↓
传递给 UnifiedTaskCard
  ↓
isKeyTask={keyTaskIds.includes(task.id)}
  ↓
显示蓝色填充的图钉
```

## 可能的问题点
1. **数据库字段不存在** - SQL 迁移未执行
2. **GET API 不返回数据** - 字段查询问题
3. **PATCH API 失败** - 权限或数据验证错误
4. **前端状态不一致** - 字段名不匹配
5. **UI 渲染错误** - 组件传值问题
