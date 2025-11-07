# 关键任务系统 - 逐层验证步骤

## ✅ 第一步：确认数据库字段存在
已确认：`key_tasks` 字段存在于 `projects` 表中

## 🔍 第二步：验证数据流链路

### 1. API GET 测试
访问：`http://localhost:3002/api/projects/{projectId}`

**检查返回 JSON 是否包含：**
```json
{
  "data": {
    "id": "...",
    "name": "...",
    "key_tasks": [任务ID数组],
    ...
  }
}
```

**如果 `key_tasks` 字段为 `null` 或空数组 `[]` → 说明没有数据**

### 2. API PATCH 测试
在浏览器控制台执行：
```javascript
fetch('/api/projects/{projectId}', {
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ key_tasks: ['task-uuid-here'] })
})
.then(r => r.json())
.then(console.log);
```

**检查返回是否成功：200 状态码**

### 3. 前端状态验证
在看板页面打开浏览器控制台：

```javascript
// 检查项目详情中的 key_tasks
console.log('Project Details:', window?.projectDetails);

// 检查 KanbanBoard 状态
console.log('Kanban Store:', window?.kanbanStore);
```

**查找 `key_tasks` 字段是否有值**

### 4. UI 验证
在任务卡片上：
- 悬停任务卡片，查看右上角是否显示图钉按钮
- 点击图钉按钮
- 检查是否立即变成蓝色填充
- 页面刷新后是否保持蓝色

## 🎯 可能的问题点

### A. API 返回空数据
- `key_tasks` 字段为 `null` 或 `[]`
- **解决方案**：手动添加测试数据

### B. PATCH API 失败
- 返回 403/500 错误
- **解决方案**：检查权限或超时问题

### C. 前端状态未更新
- API 成功但 UI 没变化
- **解决方案**：检查状态管理逻辑

### D. UI 组件问题
- 图钉按钮不显示或不响应点击
- **解决方案**：检查事件处理和样式
