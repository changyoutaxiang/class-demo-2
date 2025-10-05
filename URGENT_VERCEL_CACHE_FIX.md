# 🚨 紧急修复: Vercel缓存问题

## 当前问题
部署后仍然出现CSS MIME类型错误:
```
Refused to execute script from '.../_next/static/css/24985bb22306db16.css'
because its MIME type ('text/css') is not executable
```

## 根本原因
Vercel的Edge Network缓存了**错误的构建产物**,新部署仍在使用旧缓存。

## 立即修复步骤

### 方案1: Vercel Dashboard 清除缓存 ⚡ (推荐)

1. **登录 Vercel Dashboard**
   ```
   https://vercel.com/dashboard
   ```

2. **进入项目设置**
   - 点击项目 "AI-Project-management"
   - 进入 `Settings` 标签

3. **清除部署缓存**
   - 滚动到 `Data Cache` 部分
   - 点击 `Purge Everything` 按钮
   - 确认清除

4. **触发新部署(不使用缓存)**
   - 进入 `Deployments` 标签
   - 找到最新的部署
   - 点击右侧 `⋮` (三个点)
   - 选择 `Redeploy`
   - **关键**: 取消勾选 "Use existing Build Cache"
   - 点击 `Redeploy` 确认

5. **等待部署完成**
   - 状态变为 "Ready"
   - 访问生产URL测试

### 方案2: 强制新构建 (备选)

如果方案1不行,尝试强制触发全新构建:

```bash
cd "/Users/wangdong/Desktop/项目管理 new/project-manager"

# 修改next.config.ts强制新构建
echo "// Force rebuild $(date)" >> next.config.ts

# 提交并推送
git add next.config.ts
git commit -m "chore: force rebuild to clear Vercel cache"
git push origin main
```

然后在Vercel中:
- 等待自动部署开始
- 确保使用了新的commit
- 部署完成后测试

### 方案3: 使用Vercel CLI 清除缓存

```bash
# 安装Vercel CLI (如果还没安装)
npm i -g vercel

# 登录
vercel login

# 链接项目
cd "/Users/wangdong/Desktop/项目管理 new/project-manager"
vercel link

# 清除缓存并重新部署
vercel --force
```

## 验证修复

部署完成后,在浏览器中:

1. **清除浏览器缓存**
   ```
   Chrome: Cmd+Shift+Delete
   Safari: Cmd+Option+E
   ```

2. **硬刷新页面**
   ```
   Chrome/Safari: Cmd+Shift+R
   ```

3. **检查开发者工具**
   - 打开 F12
   - 切换到 `Network` 标签
   - 刷新页面
   - 检查CSS文件的Content-Type应该是 `text/css`
   - **不应该**有任何MIME类型错误

4. **验证workspace页面**
   ```
   https://ai-project-management-blue.vercel.app/workspace
   ```
   - 应该正常加载
   - 有完整导航栏
   - 无控制台错误

## 为什么会发生这个问题?

1. **初始错误**: 之前的部署因为数据库字段错误导致服务端渲染失败
2. **错误缓存**: 失败的HTML被Vercel CDN缓存
3. **持久化**: Edge Network的缓存TTL很长(max-age=31536000)
4. **新部署无效**: 新代码部署了,但CDN还在返回旧缓存

## 防止再次发生

修改 `vercel.json` 添加缓存版本控制:

```json
{
  "headers": [
    {
      "source": "/_next/static/(.*)",
      "headers": [
        {
          "key": "Cache-Control",
          "value": "public, max-age=31536000, immutable"
        },
        {
          "key": "x-cache-version",
          "value": "v2"
        }
      ]
    }
  ]
}
```

## 紧急联系

如果以上方案都不行,可能需要:
1. 联系Vercel支持清除CDN缓存
2. 或者临时更改项目域名
3. 或者创建新的Vercel项目

---

**创建时间**: 2025-10-05
**优先级**: 🔴 紧急
**预计修复时间**: 5-10分钟
