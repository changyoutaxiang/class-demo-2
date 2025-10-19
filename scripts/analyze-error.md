# 错误分析和诊断步骤

## 当前状态

### ✅ 已确认正常:
1. **数据库数据** - 所有数据完整:
   - ✅ 用户在 auth.users 和 public.users
   - ✅ users.auth_user_id 已设置 (= users.id)
   - ✅ project_members 表有正确的成员记录
   - ✅ 项目的 created_by 和 owner 字段正确

2. **Service Role 查询** - 绕过 RLS 可以查到数据

### ❌ 问题:
- 生产环境 API 返回 400 错误: "查询项目成员失败"
- 错误发生在 `/lib/services/members.ts` 第 90-96 行的数据库查询

## 可能的原因

### 1. RLS 策略问题 (最可能)

**当前 RLS 策略:**
```sql
CREATE POLICY "project_members_view_list"
  ON project_members FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM project_members pm
      WHERE pm.project_id = project_members.project_id
      AND pm.user_id IN (
        SELECT id FROM users WHERE auth_user_id = auth.uid() OR id::text = auth.uid()::text
      )
    )
  );
```

**问题点:**
- 子查询 `SELECT id FROM users WHERE auth_user_id = auth.uid()` 本身也受 users 表的 RLS 限制
- 可能导致循环依赖或性能问题
- `auth.uid()` 可能返回 NULL (session 问题)

**解决方案:** 简化策略,直接使用 `pm.user_id = auth.uid()`

### 2. Session/Auth 问题

**可能原因:**
- 浏览器的 session 已过期
- Cookie 包含旧的用户 ID
- JWT token 无效

**验证方法:**
在浏览器控制台执行:
```javascript
const { data: { user } } = await (await import("@/lib/supabase/client")).supabase.auth.getUser()
console.log("Current user:", user)
```

应该看到:
```json
{
  "id": "c95e3dcf-bec0-4d56-a9e0-11e2bc17b482",
  "email": "wangdong@51talk.com"
}
```

如果返回 null 或 error,说明需要重新登录。

### 3. Vercel 部署缓存

**可能原因:**
- Vercel 的 Edge Network 还在使用旧代码
- 数据库更改未立即生效 (Supabase 缓存)

**解决方法:**
- 等待 3-5 分钟让部署传播
- 或强制重新部署

## 诊断步骤

### 步骤 1: 检查用户 session ✅ 请执行
```javascript
// 在浏览器控制台执行
const { data: { user }, error } = await (await import("@/lib/supabase/client")).supabase.auth.getUser()
console.log("User:", user)
console.log("Error:", error)
```

**预期结果:** 应该看到用户信息,不应该有 error

### 步骤 2: 修复 RLS 策略 ⏳ 待执行
```sql
-- 在 Supabase SQL Editor 执行:
DROP POLICY IF EXISTS "project_members_view_list" ON project_members;

CREATE POLICY "project_members_view_list"
  ON project_members FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM project_members pm
      WHERE pm.project_id = project_members.project_id
      AND (
        pm.user_id = auth.uid()
        OR pm.user_id::text = auth.uid()::text
      )
    )
  );
```

### 步骤 3: 清除所有缓存 ⏳ 待执行
1. 浏览器开发者工具 (F12)
2. Application → Storage → Clear site data
3. 关闭所有标签页
4. 重新打开并登录

### 步骤 4: 测试 API ⏳ 待执行
```javascript
// 清除缓存后,在浏览器控制台执行:
fetch('/api/project-members?project_id=a05f208d-7912-475b-bdd6-b595a9791315')
  .then(r => r.json())
  .then(data => console.log('结果:', data))
```

## 下一步行动

1. **立即执行:** 步骤 2 (修复 RLS 策略)
2. **然后执行:** 步骤 3 (清除缓存)
3. **最后测试:** 步骤 4 (验证 API)

如果还是失败,需要:
- 检查 Vercel 的 Function Logs
- 在 Supabase Dashboard 查看 Database Logs
- 添加更多服务器端日志来定位具体错误
