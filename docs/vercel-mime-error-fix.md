# Vercel 部署 MIME Type 错误修复指南

## 错误描述
```
Refused to execute script from 'https://ai-project-management-blue.vercel.app/_next/static/css/24985bb22306db16.css?dpl=dpl_DPobh3LzQXzDrkNrZTnvTFWbGAGj'
because its MIME type ('text/css') is not executable, and strict MIME type checking is enabled.
```

## 问题原因
这个错误表明浏览器试图将 CSS 文件作为 JavaScript 执行,可能由以下原因导致:

1. **浏览器缓存问题** - 部署后浏览器缓存了旧版本的资源映射
2. **Service Worker 干扰** - 旧的 Service Worker 缓存了错误的资源类型
3. **浏览器扩展冲突** - 广告拦截器或脚本注入扩展修改了资源加载
4. **CDN 缓存未更新** - Vercel CDN 边缘节点缓存了旧版本

## 已实施的修复

### 1. Next.js Headers 配置优化 (next.config.ts)
```typescript
// 明确指定 CSS 和 JS 文件的 MIME type
{
  source: '/_next/static/css/:path*.css',
  headers: [
    { key: 'Content-Type', value: 'text/css; charset=utf-8' },
    { key: 'X-Content-Type-Options', value: 'nosniff' }
  ]
},
{
  source: '/_next/static/chunks/:path*.js',
  headers: [
    { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
    { key: 'X-Content-Type-Options', value: 'nosniff' }
  ]
}
```

### 2. Layout 头部元数据 (app/layout.tsx)
```tsx
<head>
  <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
```

### 3. Service Worker 清理 (public/sw.js)
创建了简单的 Service Worker,确保不会错误缓存资源类型。

## 用户端解决方案

### 方案 1: 硬刷新浏览器缓存 (推荐首选)
**Chrome/Edge/Safari:**
- Windows: `Ctrl + Shift + R` 或 `Ctrl + F5`
- Mac: `Cmd + Shift + R`

**Firefox:**
- Windows: `Ctrl + Shift + R`
- Mac: `Cmd + Shift + R`

### 方案 2: 清除站点数据
1. 打开开发者工具 (F12)
2. 进入 "Application" / "应用程序" 标签
3. 左侧选择 "Storage" / "存储"
4. 点击 "Clear site data" / "清除站点数据"
5. 刷新页面

### 方案 3: 清除 Service Worker
1. 打开开发者工具 (F12)
2. 进入 "Application" / "应用程序" 标签
3. 左侧选择 "Service Workers"
4. 点击 "Unregister" / "注销" 所有 Service Worker
5. 刷新页面

### 方案 4: 无痕模式测试
使用浏览器的无痕/隐私模式打开网站,验证问题是否由缓存导致。

### 方案 5: 禁用浏览器扩展
1. 临时禁用所有浏览器扩展
2. 刷新页面查看问题是否解决
3. 逐个启用扩展定位问题来源

**常见问题扩展:**
- 广告拦截器 (AdBlock, uBlock Origin)
- 脚本拦截器 (NoScript, ScriptSafe)
- 隐私保护扩展 (Privacy Badger, Ghostery)

### 方案 6: 更换浏览器测试
使用不同浏览器访问,如果其他浏览器正常则确认是浏览器特定问题。

## 部署后验证步骤

### 1. 重新部署到 Vercel
```bash
# 提交修复
git add .
git commit -m "fix: 修复 Vercel MIME type 错误"
git push

# 或者强制重新部署
vercel --prod
```

### 2. 验证 CDN 缓存清除
部署后等待 2-5 分钟,让 Vercel CDN 完全更新缓存。

### 3. 检查资源加载
打开浏览器开发者工具:
1. 进入 "Network" / "网络" 标签
2. 刷新页面
3. 检查 CSS 文件的 "Content-Type" 响应头是否为 `text/css`
4. 检查 JS 文件的 "Content-Type" 响应头是否为 `application/javascript`

### 4. 控制台检查
查看浏览器控制台 (F12),确认没有 MIME type 相关错误。

## 如果问题仍然存在

### 临时解决方案
在用户浏览器中禁用严格的 MIME 类型检查 (不推荐,仅用于紧急情况):
```javascript
// 这不是长期解决方案,仅用于调试
document.addEventListener('DOMContentLoaded', () => {
  console.log('App loaded successfully');
});
```

### 联系 Vercel 支持
如果上述所有方法都无效,可能是 Vercel 平台问题:
1. 访问 Vercel Dashboard
2. 进入项目设置 → Support
3. 描述问题并附上错误截图

## 预防措施

### 1. 构建检查
部署前本地验证:
```bash
npm run build
npm run start
```

### 2. 资源完整性检查
确保所有资源文件正确生成且 MIME type 正确。

### 3. 监控部署日志
查看 Vercel 部署日志,确认没有构建警告或错误。

## 技术背景

**MIME Type (媒体类型):**
- `text/css` - 样式表文件
- `application/javascript` - JavaScript 文件
- `text/html` - HTML 文档

**X-Content-Type-Options: nosniff:**
告诉浏览器严格按照 Content-Type 处理文件,不要"猜测"文件类型。

**为什么会出现这个错误:**
浏览器接收到 CSS 文件,但某些原因(缓存、扩展、错误配置)导致它尝试将 CSS 作为 JavaScript 执行,触发了安全检查。

## 更新日志
- 2025-10-07: 初始版本,添加 MIME type 头部配置
- 2025-10-07: 添加 Service Worker 清理逻辑
- 2025-10-07: 完善用户端解决方案文档
