# Vercel 环境变量配置指南

## 问题：新项目卡片组件在 Vercel 部署后没有显示

**原因**：缺少环境变量 `NEXT_PUBLIC_USE_PROJECT_CARD_NEO`

## 解决方案

### 步骤 1：登录 Vercel 控制台

访问：https://vercel.com/dashboard

### 步骤 2：进入项目设置

1. 找到您的项目（AI-Project-management）
2. 点击进入项目
3. 点击顶部的 **Settings** 标签

### 步骤 3：添加环境变量

1. 在左侧菜单中选择 **Environment Variables**
2. 点击 **Add New** 按钮
3. 填写以下信息：
   - **Name**: `NEXT_PUBLIC_USE_PROJECT_CARD_NEO`
   - **Value**: `true`
   - **Environment**: 选择所有环境（Production, Preview, Development）
4. 点击 **Save** 保存

### 步骤 4：重新部署

**方式一：触发新部署**
- 在 **Deployments** 标签中
- 找到最新的部署
- 点击右侧的三个点 `...`
- 选择 **Redeploy**
- 点击 **Redeploy** 确认

**方式二：推送新提交**
```bash
git commit --allow-empty -m "chore: trigger redeployment"
git push origin main
```

### 步骤 5：验证

1. 等待部署完成（约 2-3 分钟）
2. 访问您的生产环境 URL
3. 进入 **项目管理** 页面
4. 确认看到新版卡片组件（带有 OKR、风险、进度环等元素）

## 新旧卡片对比

### 旧版卡片（ProjectCard）
- 简单的项目信息展示
- 基础的任务统计
- 无 OKR 和风险展示

### 新版卡片（ProjectCardNeo）
✨ **增强功能**：
- 🎯 OKR 目标和关键结果展示
- ⚠️ 风险监控（最多显示 3 条）
- 📊 双进度环（时间进度 vs 任务进度）
- 🔄 进行中任务列表
- 💰 预算使用情况
- 📋 文档槽位（背景、进程、价值）
- 🎨 更丰富的视觉设计

## 其他可能需要的环境变量

确保以下环境变量也已在 Vercel 中配置：

```env
# Supabase（必需）
NEXT_PUBLIC_SUPABASE_URL=你的_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=你的_anon_key
SUPABASE_SERVICE_ROLE_KEY=你的_service_role_key

# OpenRouter AI（必需）
OPENROUTER_API_KEY=你的_openrouter_key
OPENROUTER_MODEL_PRIMARY=deepseek/deepseek-chat-v3.1
OPENROUTER_MODEL_BACKUP=anthropic/claude-sonnet-4
OPENROUTER_MODEL_FAST=deepseek/deepseek-chat-v3.1

# Application
NEXT_PUBLIC_APP_URL=https://你的域名.vercel.app
NODE_ENV=production

# Feature Flags
NEXT_PUBLIC_USE_PROJECT_CARD_NEO=true
```

## 故障排查

### 问题 1：环境变量没有生效
**解决方案**：
- 确认变量名完全正确（区分大小写）
- 确认值为 `true`（小写）
- 重新部署项目

### 问题 2：部署失败
**解决方案**：
- 检查 Vercel 部署日志
- 确认所有必需的环境变量都已配置
- 检查 TypeScript 编译错误

### 问题 3：仍然显示旧卡片
**解决方案**：
- 清除浏览器缓存
- 使用无痕模式访问
- 检查浏览器控制台是否有错误

## 联系支持

如果问题仍未解决，请：
1. 检查 Vercel 部署日志
2. 检查浏览器控制台错误
3. 提供详细的错误信息

---

**最后更新**: 2025-10-10
**文档版本**: 1.0.0
