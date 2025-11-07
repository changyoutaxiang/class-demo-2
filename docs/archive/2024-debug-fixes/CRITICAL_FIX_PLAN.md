# 关键任务系统 - 紧急修复方案

## 🚨 第一步：验证数据库字段（最关键）

### 在 Supabase SQL Editor 执行：
```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'projects' AND column_name LIKE '%key%';
```

**如果结果为空**（没有 key_tasks 字段）：
```sql
-- 立即执行此 SQL 添加字段
ALTER TABLE projects
ADD COLUMN IF NOT EXISTS key_tasks UUID[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS key_task VARCHAR(200);

-- 创建索引提升性能
CREATE INDEX IF NOT EXISTS idx_projects_key_tasks ON projects USING GIN (key_tasks);
```

## ✅ 第二步：验证 API 返回数据

### 测试 GET 请求：
访问：`http://localhost:3002/api/projects/{projectId}`

**检查返回 JSON 是否包含 `key_tasks` 字段**

### 测试 PATCH 请求：
```bash
curl -X PATCH http://localhost:3002/api/projects/{projectId} \
  -H 'Content-Type: application/json' \
  -d '{"key_tasks":["task-uuid-1","task-uuid-2"]}'
```

**检查返回状态和响应**

## 🔧 第三步：验证前端代码

### 已修复的文件：
- ✅ `components/task/unified-task-card.tsx` - 图钉样式
- ✅ `lib/stores/kanban-project-store.ts` - key_tasks 字段
- ✅ `components/kanban/KanbanBoard.tsx` - 数据传递
- ✅ `app/api/projects/[id]/route.ts` - API 处理

### 验证要点：
1. 所有组件使用 `key_tasks`（不是 `key_task_ids`）
2. API 接收和返回统一字段名
3. UI 正确传递 `isKeyTask` 属性

## 🎯 立即执行检查清单

- [ ] 数据库是否有 key_tasks 字段？
- [ ] GET API 返回 key_tasks 数组？
- [ ] PATCH API 更新成功？
- [ ] 前端正确解析 key_tasks？
- [ ] 图钉显示蓝色填充？
- [ ] 状态页面刷新后保持？

## 如果问题仍然存在

**可能的原因：**
1. 缓存问题 - 清除浏览器缓存
2. 权限问题 - 检查 RLS 策略
3. 类型问题 - 检查 TypeScript 类型定义

**解决方案：**
- 硬刷新浏览器（Ctrl+Shift+R）
- 检查浏览器控制台错误
- 重新登录刷新会话
