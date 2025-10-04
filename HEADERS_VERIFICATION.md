# Headers 配置验证指南

## 修复内容总结

### 1. 修复了路径匹配冲突
**问题**: 原来的 `/:path*.css` 和 `/:path*.js` 会匹配所有路径，包括 `_next/static`，导致缓存策略被覆盖。

**修复**: 使用负向前瞻 `(?!_next)` 排除 `_next` 目录：
- `/:path((?!_next).*).css` - 只匹配非 _next 目录的 CSS
- `/:path((?!_next).*).js` - 只匹配非 _next 目录的 JS

### 2. 增强了 MIME 类型支持
新增支持的文件类型：
- ✅ CSS - `text/css`
- ✅ JavaScript - `application/javascript`
- ✅ WebAssembly - `application/wasm`（用于 tiktoken）
- ✅ JSON - `application/json`
- ✅ SVG - `image/svg+xml`

### 3. 添加了全局安全头部
- `X-Frame-Options: DENY` - 防止点击劫持
- `X-Content-Type-Options: nosniff` - 防止 MIME 嗅探
- `Referrer-Policy: strict-origin-when-cross-origin` - 控制 Referer 泄露
- `Permissions-Policy` - 禁用不需要的浏览器 API

### 4. 优化了缓存策略
- `_next/static/*` - 1年 immutable（构建生成的资源）
- `/static/*` - 1天 + must-revalidate（用户资源）
- `favicon.ico` 等 - 1周缓存

## 部署后验证步骤

### 1. 检查 MIME 类型
在浏览器开发者工具 Network 面板检查：

```
✅ 期望结果：
- CSS 文件: Content-Type: text/css; charset=utf-8
- JS 文件: Content-Type: application/javascript; charset=utf-8
- WASM 文件: Content-Type: application/wasm
- JSON 文件: Content-Type: application/json; charset=utf-8
- SVG 文件: Content-Type: image/svg+xml
```

### 2. 检查缓存头部
检查 `_next/static/` 下的文件：

```
✅ 期望结果：
- Cache-Control: public, max-age=31536000, immutable
- X-Content-Type-Options: nosniff
```

### 3. 检查安全头部
检查任意页面的响应头：

```
✅ 期望结果：
- X-Frame-Options: DENY
- X-Content-Type-Options: nosniff
- Referrer-Policy: strict-origin-when-cross-origin
- Permissions-Policy: camera=(), microphone=(), geolocation=()
```

### 4. 检查控制台错误
**重点检查**:
- ❌ 不应该有 "MIME type mismatch" 错误
- ❌ 不应该有 "Failed to load resource" 与 MIME 相关的错误
- ❌ 不应该有 CSS 被当作 script 执行的警告

## 快速验证脚本

部署后在浏览器控制台运行：

```javascript
// 检查关键资源的响应头
fetch('/_next/static/css/app/layout.css', { method: 'HEAD' })
  .then(res => {
    console.log('✅ CSS Content-Type:', res.headers.get('content-type'));
    console.log('✅ CSS Cache-Control:', res.headers.get('cache-control'));
  });

fetch('/_next/static/chunks/main.js', { method: 'HEAD' })
  .then(res => {
    console.log('✅ JS Content-Type:', res.headers.get('content-type'));
    console.log('✅ JS Cache-Control:', res.headers.get('cache-control'));
  });

// 检查安全头部
fetch(window.location.href, { method: 'HEAD' })
  .then(res => {
    console.log('✅ X-Frame-Options:', res.headers.get('x-frame-options'));
    console.log('✅ X-Content-Type-Options:', res.headers.get('x-content-type-options'));
    console.log('✅ Referrer-Policy:', res.headers.get('referrer-policy'));
  });
```

## 常见问题排查

### Q1: 仍然看到 MIME 类型错误
**排查步骤**:
1. 清除浏览器缓存
2. 检查 Vercel 是否成功部署了新配置
3. 查看 Vercel 日志中的 headers 配置是否生效
4. 使用 `curl -I` 命令直接检查响应头

### Q2: 静态资源没有缓存
**可能原因**:
1. 路径匹配规则不正确
2. Vercel 的 CDN 缓存未生效
3. 浏览器禁用了缓存

**解决方法**:
```bash
# 使用 curl 检查响应头
curl -I https://your-domain.vercel.app/_next/static/chunks/main.js
```

### Q3: 安全头部未生效
**检查**:
1. 是否被其他中间件覆盖
2. Vercel 配置是否有冲突
3. 是否需要在 `vercel.json` 中也配置

## 性能影响评估

### 预期性能提升
1. **减少请求错误**: 修复 MIME 类型后，浏览器不会重新请求资源
2. **改善缓存命中率**: immutable 资源可以长期缓存
3. **减少带宽消耗**: 正确的缓存策略减少重复下载

### 监控指标
- Lighthouse Score（应该提升）
- First Contentful Paint（FCP）
- Largest Contentful Paint（LCP）
- Time to Interactive（TTI）

## 后续优化建议

### 1. 添加 CSP（Content Security Policy）
如果需要更严格的安全防护，可以添加：

```typescript
{
  key: 'Content-Security-Policy',
  value: "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline';"
}
```

⚠️ **注意**: CSP 配置较为复杂，建议逐步启用，避免破坏现有功能。

### 2. 启用 Brotli 压缩
Vercel 自动支持，无需配置。

### 3. 添加 Preload/Prefetch 头部
对关键资源添加 Link 头部：

```typescript
{
  key: 'Link',
  value: '</path/to/critical.css>; rel=preload; as=style'
}
```

## 回滚方案

如果新配置导致问题，可以快速回滚：

```typescript
// 最小化配置（仅修复 MIME 类型）
async headers() {
  return [
    {
      source: '/_next/static/:path*',
      headers: [
        {
          key: 'Cache-Control',
          value: 'public, max-age=31536000, immutable',
        },
      ],
    },
  ];
}
```

## 联系支持

如有问题，请检查：
1. Vercel 部署日志
2. 浏览器开发者工具的 Network 面板
3. Vercel 的 Headers 文档: https://vercel.com/docs/edge-network/headers

---
最后更新: 2025-09-27
