# 问题诊断和修复指南

## 🔍 问题诊断步骤

### 1. 访问 API 测试页面

部署后，访问以下 URL 进行 API 功能测试：

```
https://your-domain.vercel.app/api-test
```

这个页面会测试所有 AI 和向量功能的 API 端点，帮助你快速定位问题。

### 2. 检查测试结果

API 测试页面会测试以下功能：

- ✅ AI 生成标题
- ✅ AI 生成标签  
- ✅ AI 文本润色
- ✅ 语义搜索
- ✅ 智能标签推荐
- ✅ 知识图谱

每个测试会显示：
- **成功（绿色）**：API 正常工作
- **失败（红色）**：显示错误信息和详细内容

## 🚨 常见问题和解决方案

### 问题1：三个紫色AI按钮点击无反应

**可能原因：**
1. 环境变量未配置
2. API 密钥无效
3. 网络请求被阻止

**诊断步骤：**

1. **打开浏览器开发者工具（F12）**
   - 切换到 Console 标签
   - 点击紫色按钮
   - 查看是否有错误信息或控制台日志

2. **检查控制台日志：**
   ```
   [EditorToolbar] AI 按钮点击: title
   [EditorToolbar] AI 按钮点击: tags
   [EditorToolbar] AI 按钮点击: polish
   ```
   - 如果看到这些日志，说明按钮点击事件正常
   - 如果没有看到，说明前端代码有问题

3. **检查 Network 标签：**
   - 查看是否有 API 请求发出
   - 查看请求的响应状态码
   - 如果是 500 错误，可能是环境变量未配置
   - 如果是 401/403 错误，可能是 API 密钥无效

**解决方案：**

#### 方案A：在 Vercel 中配置环境变量

1. 登录 Vercel Dashboard
2. 选择你的项目
3. 进入 **Settings** → **Environment Variables**
4. 添加以下环境变量：

```bash
# 阿里云 DashScope API（向量搜索和 Embedding）
DASHSCOPE_API_KEY=sk-xxxxxxxxxxxxx

# OpenRouter API（AI 文本生成）
OPENROUTER_API_KEY=sk-or-xxxxxxxxxxxxx

# Supabase 配置
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJxxxxx
SUPABASE_SERVICE_ROLE_KEY=eyJxxxxx
```

5. **重新部署**项目（Environment Variables 更改后需要触发新部署）

#### 方案B：检查 API 密钥是否有效

使用 API 测试页面测试所有功能：

1. 访问 `https://your-domain.vercel.app/api-test`
2. 点击"开始测试"按钮
3. 查看哪些 API 失败了
4. 根据错误信息调整对应的 API 密钥

### 问题2：找不到知识图谱入口

**解决方案：**

知识图谱现在已添加到侧边栏导航中：

1. 在左侧边栏找到**网络图标**（📊）
2. 标签显示为"知识图谱"
3. 带有新功能提示点（红色小点）
4. 点击即可访问知识图谱页面

或者直接访问：
```
https://your-domain.vercel.app/knowledge-graph
```

### 问题3：向量搜索不返回结果

**可能原因：**
1. 数据库中没有笔记的向量数据
2. pgvector 扩展未启用
3. 数据库函数未正确创建

**诊断步骤：**

1. **检查 Supabase 数据库：**
   ```sql
   -- 检查是否有向量数据
   SELECT id, title, content_vector IS NOT NULL as has_vector
   FROM notebooks
   LIMIT 10;
   
   -- 检查 pgvector 扩展
   SELECT * FROM pg_extension WHERE extname = 'vector';
   
   -- 检查数据库函数
   SELECT routine_name 
   FROM information_schema.routines 
   WHERE routine_schema = 'public' 
   AND routine_name LIKE '%search%';
   ```

2. **运行 SQL 迁移：**
   
   确保以下 SQL 文件已在 Supabase 中执行：
   - `supabase/migrations/20251010_semantic_search_v4.sql`
   - `supabase/migrations/20251010_smart_tag_suggestions.sql`
   - `supabase/migrations/20251010_knowledge_graph.sql`

3. **为现有笔记生成向量：**

   如果数据库中已有笔记但没有向量数据，需要批量生成：
   
   ```typescript
   // 可以创建一个管理员脚本来批量生成向量
   // 参考 lib/ai/embedding-service.ts
   ```

### 问题4：智能标签推荐不工作

**检查清单：**

1. ✅ 数据库函数已创建（`recommend_tags_*` 系列函数）
2. ✅ 项目中至少有一些带标签的笔记
3. ✅ Supabase 连接正常
4. ✅ 用户已登录并有权限

**测试方法：**

在笔记编辑页面：
1. 点击工具栏的 **Tags** 紫色按钮
2. 标签管理器会显示
3. 点击"💡 智能推荐"按钮
4. 应该会看到推荐的标签列表

## 📊 监控和日志

### 前端日志

在浏览器控制台查看：
- 按钮点击事件日志
- API 请求和响应
- 错误信息

### 后端日志

在 Vercel Dashboard 查看：
1. 进入项目的 **Deployments** 页面
2. 点击最新的部署
3. 查看 **Functions** 标签
4. 点击相应的 API 路由查看日志

### Supabase 日志

在 Supabase Dashboard 查看：
1. 进入 **Logs** 页面
2. 选择 **Postgres Logs**
3. 查看数据库查询和错误

## 🔧 快速修复命令

### 重新部署 Vercel

```bash
# 触发新部署
git commit --allow-empty -m "Trigger redeploy"
git push origin main
```

### 清除 Vercel 构建缓存

在 Vercel Dashboard：
1. Settings → General
2. 向下滚动找到 "Build & Development Settings"
3. 点击 "Clear Build Cache & Redeploy"

### 重新运行 SQL 迁移

在 Supabase SQL Editor 中执行迁移文件：
```sql
-- 先删除旧函数（如果需要）
DROP FUNCTION IF EXISTS semantic_search_notebooks_v4;
DROP FUNCTION IF EXISTS hybrid_search_notebooks_v4;
-- 然后重新运行迁移文件
```

## 📞 获取帮助

如果上述方法都无法解决问题：

1. **收集信息：**
   - API 测试页面的截图
   - 浏览器控制台的错误信息
   - Vercel 部署日志
   - Supabase 数据库日志

2. **检查配置：**
   - 所有环境变量是否正确配置
   - API 密钥是否有效
   - 数据库迁移是否成功

3. **尝试本地运行：**
   ```bash
   npm run dev
   ```
   看看本地是否能正常工作，帮助定位是配置问题还是代码问题

## ✅ 验证修复

修复后，使用以下清单验证所有功能：

- [ ] 访问 `/api-test` 页面，所有测试通过
- [ ] 侧边栏能看到知识图谱入口
- [ ] 点击知识图谱能正常显示
- [ ] 在笔记编辑页面，三个紫色按钮都能正常工作：
  - [ ] AI 生成标题
  - [ ] AI 生成标签
  - [ ] AI 文本润色
- [ ] 语义搜索能返回相关结果
- [ ] 智能标签推荐能显示建议
- [ ] 相关笔记推荐正常显示

---

**最后更新：** 2025-10-10
