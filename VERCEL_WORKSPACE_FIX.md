# Workspace页面MIME类型错误修复指南

## 问题诊断

### 错误信息
```
Refused to execute script from 'https://ai-project-management-blue.vercel.app/_next/static/css/24985bb22306db16.css?dpl=dpl_5c1Y85c2uhpLaEzVTsvYavENzcVH'
because its MIME type ('text/css') is not executable, and strict MIME type checking is enabled.
```

### 问题原因
这是一个**Vercel部署特有问题**,而非代码问题:
- 浏览器试图将CSS文件作为JavaScript执行
- 通常由Vercel构建缓存或CDN缓存导致
- 本地开发环境正常,说明代码没有问题

## 解决方案

### 方案1: 清除Vercel部署缓存 (推荐)

1. **登录Vercel Dashboard**
   - 访问 https://vercel.com
   - 进入项目: AI-Project-management

2. **触发重新部署**
   - 进入 `Deployments` 标签
   - 找到最新的部署
   - 点击右侧的 `⋮` (三个点)
   - 选择 `Redeploy`
   - **重要**: 勾选 `Use existing Build Cache` 的**反选**选项

3. **清除浏览器缓存**
   ```
   Chrome: Cmd+Shift+Delete -> 清除缓存
   Safari: Cmd+Option+E -> 清空缓存
   ```

### 方案2: 强制新构建

1. **在本地做一个小改动**
   ```bash
   cd /Users/wangdong/Desktop/项目管理\ new/project-manager

   # 在next.config.ts添加注释或修改
   git add .
   git commit -m "fix: force rebuild to clear Vercel cache"
   git push origin main
   ```

2. **等待Vercel自动部署**
   - Vercel会检测到新提交并自动部署
   - 新构建会清除旧缓存

### 方案3: 检查Vercel环境变量

访问 Vercel Dashboard -> Settings -> Environment Variables
确保以下变量正确设置:

```env
NEXT_PUBLIC_SUPABASE_URL=https://zdgszsstnijidrcmnoqj.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
OPENROUTER_API_KEY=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
NEXT_PUBLIC_APP_URL=https://ai-project-management-blue.vercel.app
```

### 方案4: 修改vercel.json配置

如果上述方案都不行,可以尝试修改 `vercel.json`:

```json
{
  "functions": {
    "app/api/ai/*.ts": {
      "maxDuration": 30
    }
  },
  "headers": [
    {
      "source": "/_next/static/(.*)",
      "headers": [
        {
          "key": "Cache-Control",
          "value": "public, max-age=31536000, immutable"
        }
      ]
    },
    {
      "source": "/:path*",
      "headers": [
        {
          "key": "X-Content-Type-Options",
          "value": "nosniff"
        },
        {
          "key": "X-Frame-Options",
          "value": "DENY"
        }
      ]
    }
  ]
}
```

## 验证步骤

1. **访问workspace页面**
   ```
   https://ai-project-management-blue.vercel.app/workspace
   ```

2. **打开开发者工具**
   - 按 F12 或 Cmd+Option+I
   - 切换到 `Network` 标签
   - 刷新页面

3. **检查CSS文件**
   - 查找 `24985bb22306db16.css`
   - 确认 `Content-Type` 为 `text/css`
   - 确认没有作为 `<script>` 标签加载

4. **检查控制台**
   - 切换到 `Console` 标签
   - 确认没有MIME类型错误

## 本地验证

本地环境已验证正常:
```bash
npm run dev
# 访问 http://localhost:3001/workspace
# ✅ 正常重定向到登录页面(因为没有会话)
# ✅ 没有MIME类型错误
```

## 技术说明

### 为什么本地正常,Vercel出错?

1. **构建差异**
   - 本地: 使用 `next dev` (开发模式,无优化)
   - Vercel: 使用 `next build` (生产模式,完全优化)

2. **缓存机制**
   - 本地: 每次启动都重新编译
   - Vercel: 使用持久化构建缓存和CDN缓存

3. **静态资源处理**
   - 本地: 直接从文件系统服务
   - Vercel: 通过CDN分发,有额外的缓存层

### vercel.json配置解析

```json
{
  "headers": [
    {
      "source": "/:path*\\.css",  // 匹配所有CSS文件
      "headers": [
        {
          "key": "Cache-Control",
          "value": "public, max-age=31536000, immutable"
        }
      ]
    }
  ]
}
```

这个配置是正确的,但可能被Vercel的默认配置覆盖。

## 相关资源

- [Vercel缓存文档](https://vercel.com/docs/concepts/edge-network/caching)
- [Next.js静态资源优化](https://nextjs.org/docs/app/building-your-application/optimizing/static-assets)
- [Vercel Headers配置](https://vercel.com/docs/project-configuration#project-configuration/headers)

## 常见问题

### Q: 为什么清除浏览器缓存还不行?
A: 需要同时清除Vercel的CDN缓存和浏览器缓存。使用方案1的Redeploy(不使用缓存)。

### Q: 多久会自动恢复?
A: 如果不主动清除,CSS文件的缓存会保留一年(`max-age=31536000`)。

### Q: 会影响其他页面吗?
A: 可能会。这个问题通常是全局性的,建议重新部署整个项目。

---

**最后更新**: 2025-10-05
**状态**: 本地验证通过,等待Vercel重新部署
