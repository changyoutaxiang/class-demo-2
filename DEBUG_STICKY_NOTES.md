# 便利贴功能调试指南

## 问题症状
- "Failed to fetch" 错误
- 便利贴功能无法加载
- 项目仪表板数据加载失败
- 页面反复刷新

## 根本原因

### 主要问题：Vercel环境变量未生效
虽然 `vercel.json` 中已配置所有必需的环境变量，但**Vercel需要重新部署才能使新配置生效**。

### 次要问题：sticky_notes表缺失（已修复）
数据库迁移文件 `20251106_add_sticky_notes_table.sql` 已创建，但需要：
1. 在Supabase控制台执行SQL
2. 重新部署Vercel

## 解决方案

### 步骤1：重新部署Vercel（必需）
进入Vercel控制台 → 您的项目 → 点击"Redeploy"按钮

等待部署完成（约2-3分钟）

### 步骤2：验证SQL迁移
在Supabase SQL编辑器中执行：
```sql
SELECT * FROM sticky_notes LIMIT 1;
```

如果返回空结果集或无错误，说明表已创建成功。

### 步骤3：检查浏览器调试信息
重新部署后：
1. 打开看板页面
2. 打开浏览器开发者工具（F12）
3. 切换到"Network"标签
4. 刷新页面
5. 查看请求：
   - `/api/sticky-notes?projectId=...` - 应该返回200状态码
   - `/api/projects/{id}` - 应该返回200状态码
6. 切换到"Console"标签，查看调试日志：
   - `【STICKY-API】收到请求`
   - `【PROJECTS-API】收到请求`

## 错误排查

### 错误1：401 Unauthorized
**原因**：认证状态异常
**解决**：
- 检查是否已登录
- 清空浏览器Cookie和LocalStorage
- 重新登录

### 错误2：503 Service Unavailable
**原因**：中间件认证错误
**解决**：
- 确认Vercel环境变量已配置
- 重新部署Vercel

### 错误3：TypeError: Failed to fetch
**原因**：网络连接或Supabase服务异常
**解决**：
- 检查Supabase服务状态：https://status.supabase.com/
- 确认网络连接正常
- 重新部署Vercel

### 错误4：404 Not Found（sticky_notes表）
**原因**：数据库迁移未执行
**解决**：
- 在Supabase控制台执行迁移SQL
- 或运行：`npm run db:migrate`（如果存在此命令）

## 日志分析

### 正常日志（成功）
```
【STICKY-API】收到请求 { url: '/api/sticky-notes?projectId=...', method: 'GET' }
【STICKY-API】Supabase客户端创建成功
【STICKY-API】用户认证结果 { hasUser: true, error: null }
```

### 错误日志（认证失败）
```
【STICKY-API】收到请求 { url: '/api/sticky-notes?projectId=...', method: 'GET' }
【STICKY-API】未认证，返回401
```

### 错误日志（网络错误）
```
【STICKY-API】错误详情: TypeError: Failed to fetch
【STICKY-API】错误堆栈: ...
```

## 调试代码

### 前端调试
在 `KeyInfoCard.tsx` 中添加：
```typescript
useEffect(() => {
  console.log('【DEBUG】KeyInfoCard 渲染', { projectId, isLoading });
  if (projectId) {
    fetchStickyNotes();
  }
}, [projectId]);
```

### API调试
日志已添加在：
- `app/api/sticky-notes/route.ts`
- `app/api/projects/[id]/route.ts`

## 验证清单

- [ ] Vercel已重新部署
- [ ] sticky_notes表已创建
- [ ] 浏览器控制台无401错误
- [ ] API请求返回200状态码
- [ ] 便利贴内容可正常保存
- [ ] 页面无反复刷新

## 预防措施

### 1. 环境变量管理
所有环境变量已配置在 `vercel.json` 中，包括：
```json
{
  "env": {
    "NEXT_PUBLIC_SUPABASE_URL": "https://zdgszsstnijidrcmnoqj.supabase.co",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY": "...",
    "SUPABASE_SERVICE_ROLE_KEY": "...",
    "OPENROUTER_API_KEY": "...",
    // ...
  }
}
```

### 2. 数据库迁移
所有迁移文件位于 `supabase/migrations/`，需手动在Supabase控制台执行。

### 3. 错误处理
API已优化为返回200状态码和空数据，让前端优雅降级。

## 联系支持

如果问题仍然存在：
1. 收集浏览器Network面板截图
2. 收集Console日志
3. 收集Vercel部署日志
4. 提供具体错误信息

---

**最后更新**：2025-11-07
**状态**：等待重新部署验证
