# 部署脚本使用指南

## 📋 目录

- [快速开始](#快速开始)
- [前置要求](#前置要求)
- [设置Deploy Hooks](#设置deploy-hooks)
- [使用方法](#使用方法)
- [故障排查](#故障排查)
- [安全说明](#安全说明)

---

## 🚀 快速开始

### 1. 创建Vercel Deploy Hooks

访问你的Vercel项目设置页面:

```
https://vercel.com/dashboard → 选择项目 → Settings → Git
```

在 **Deploy Hooks** 部分创建两个Hook:

- **Production Hook**: 用于生产环境部署
- **Preview Hook**: 用于预览环境部署

### 2. 设置环境变量

将生成的Hook URL添加到你的shell配置文件:

```bash
# 编辑 ~/.bashrc 或 ~/.zshrc
nano ~/.bashrc

# 添加以下内容:
export VERCEL_DEPLOY_HOOK_PRODUCTION='https://api.vercel.com/v1/integrations/deploy/prj_xxx/xxx'
export VERCEL_DEPLOY_HOOK_PREVIEW='https://api.vercel.com/v1/integrations/deploy/prj_xxx/xxx'

# 保存并重新加载配置
source ~/.bashrc
```

### 3. 运行脚本

```bash
# 部署到生产环境
./scripts/trigger-deploy.sh production

# 部署到预览环境
./scripts/trigger-deploy.sh preview

# 部署并等待完成
./scripts/trigger-deploy.sh production wait
```

---

## 📦 前置要求

### 必需工具

- **curl**: HTTP请求工具 (通常系统自带)
- **jq** (推荐): JSON解析工具

#### 安装jq

```bash
# macOS
brew install jq

# Ubuntu/Debian
sudo apt install jq

# CentOS/RHEL
sudo yum install jq
```

### 环境变量

| 变量名 | 必需? | 说明 |
|-------|------|------|
| `VERCEL_DEPLOY_HOOK_PRODUCTION` | ✅ | 生产环境Deploy Hook URL |
| `VERCEL_DEPLOY_HOOK_PREVIEW` | 可选 | 预览环境Deploy Hook URL |

---

## 🔧 设置Deploy Hooks

### 什么是Deploy Hooks?

Deploy Hooks是Vercel提供的一次性URL,用于触发项目部署。它们比API Token更安全:

- ✅ 不需要管理API Token
- ✅ 泄露风险低(只能触发部署,不能读取/修改项目)
- ✅ 可以为不同环境创建多个Hook
- ✅ 可以随时删除和重新生成

### 创建步骤详解

#### 步骤1: 访问项目设置

1. 登录 [Vercel Dashboard](https://vercel.com/dashboard)
2. 选择你的项目
3. 点击 **Settings** 标签
4. 在左侧菜单选择 **Git**

#### 步骤2: 创建Production Hook

1. 滚动到 **Deploy Hooks** 部分
2. 点击 **Create Hook**
3. 填写表单:
   - **Name**: `Production Deploy` (或任意名称)
   - **Git Branch**: `main` (或你的生产分支)
   - **Environment**: 选择 `Production`
4. 点击 **Create Hook**
5. **复制生成的URL** (类似: `https://api.vercel.com/v1/integrations/deploy/prj_xxx/xxx`)

#### 步骤3: 创建Preview Hook (可选)

重复步骤2,但选择:
- **Name**: `Preview Deploy`
- **Git Branch**: `develop` (或你的开发分支)
- **Environment**: 选择 `Preview`

#### 步骤4: 保存URL到环境变量

```bash
# 方法1: 直接导出(仅当前终端会话有效)
export VERCEL_DEPLOY_HOOK_PRODUCTION='your-production-hook-url'
export VERCEL_DEPLOY_HOOK_PREVIEW='your-preview-hook-url'

# 方法2: 添加到shell配置文件(永久有效)
echo "export VERCEL_DEPLOY_HOOK_PRODUCTION='your-production-hook-url'" >> ~/.bashrc
echo "export VERCEL_DEPLOY_HOOK_PREVIEW='your-preview-hook-url'" >> ~/.bashrc
source ~/.bashrc

# 验证设置
echo $VERCEL_DEPLOY_HOOK_PRODUCTION
```

---

## 📖 使用方法

### 基本用法

```bash
# 语法
./scripts/trigger-deploy.sh [environment] [wait]

# 参数说明
# environment: production|prod|preview|dev (默认: production)
# wait: 添加此参数会等待部署完成(可选)
```

### 使用示例

#### 示例1: 部署到生产环境

```bash
./scripts/trigger-deploy.sh production
```

输出示例:
```
🚀 Vercel部署触发器
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📦 部署目标: 生产环境 (Production)
🔄 正在发送部署请求...

✅ 部署请求已成功发送!

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📊 部署信息:
  🆔 任务ID: dpl_xxx
  🕐 创建时间: 2025-10-06 14:30:15
  📍 部署URL: https://project-manager-xxx.vercel.app

🔗 相关链接:
  📊 实时日志: https://vercel.com/dashboard
  📈 部署历史: https://vercel.com/dashboard
  ⚙️  项目设置: https://vercel.com/dashboard
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

💡 提示: 部署通常需要2-5分钟完成
```

#### 示例2: 部署到预览环境

```bash
./scripts/trigger-deploy.sh preview
```

#### 示例3: 检测到未提交的更改

```bash
./scripts/trigger-deploy.sh production

# 输出:
⚠️  检测到未提交的更改
💡 提示: Vercel将部署最新的Git提交,不包含本地更改

是否继续部署? (y/N)
```

#### 示例4: 使用简写

```bash
# 'prod' 是 'production' 的简写
./scripts/trigger-deploy.sh prod

# 'dev' 是 'preview' 的简写
./scripts/trigger-deploy.sh dev
```

---

## 🔍 故障排查

### 问题1: 缺少Deploy Hook URL

**错误信息**:
```
❌ 错误: 缺少Deploy Hook URL环境变量
```

**解决方案**:
1. 检查环境变量是否正确设置:
   ```bash
   echo $VERCEL_DEPLOY_HOOK_PRODUCTION
   ```
2. 如果为空,重新设置环境变量并重新加载配置
3. 确认变量名拼写正确(区分大小写)

---

### 问题2: HTTP 404错误

**错误信息**:
```
❌ 部署请求失败 (HTTP 404)
错误: Hook not found
```

**可能原因**:
- Deploy Hook已被删除
- Hook URL不正确或已过期
- 项目已被删除或移动

**解决方案**:
1. 访问Vercel Dashboard → Settings → Git
2. 检查Deploy Hooks是否存在
3. 如果不存在,重新创建Hook
4. 更新环境变量为新的Hook URL

---

### 问题3: HTTP 403错误

**错误信息**:
```
❌ 部署请求失败 (HTTP 403)
错误: Forbidden
```

**可能原因**:
- Hook权限问题
- Vercel账户被暂停
- 项目访问权限被撤销

**解决方案**:
1. 检查Vercel账户状态
2. 确认对项目有部署权限
3. 联系项目管理员

---

### 问题4: 缺少curl

**错误信息**:
```
❌ 错误: 缺少curl命令
```

**解决方案**:
```bash
# macOS (通常已预装)
brew install curl

# Ubuntu/Debian
sudo apt install curl

# CentOS/RHEL
sudo yum install curl
```

---

### 问题5: 部署成功但网站未更新

**可能原因**:
1. CDN缓存未清除
2. 浏览器缓存未清除
3. 部署的分支不是最新代码

**解决方案**:
1. 等待5-10分钟(CDN传播时间)
2. 强制刷新浏览器: `Ctrl+Shift+R` (Windows/Linux) 或 `Cmd+Shift+R` (macOS)
3. 检查Vercel Dashboard确认部署状态
4. 验证Git分支是否是最新的

---

## 🔒 安全说明

### 为什么使用Deploy Hooks而不是API Token?

| 特性 | Deploy Hooks | API Token |
|------|--------------|-----------|
| **安全性** | ✅ 高 (仅能触发部署) | ⚠️ 低 (完全控制权限) |
| **泄露风险** | ✅ 低 (单一功能) | 🔴 高 (泄露后可删除项目) |
| **管理复杂度** | ✅ 简单 (一次性URL) | ⚠️ 复杂 (需轮换和权限管理) |
| **撤销** | ✅ 容易 (直接删除Hook) | ⚠️ 麻烦 (需重新生成Token) |

### 安全最佳实践

1. **不要将Hook URL提交到Git**
   ```bash
   # 确保.bashrc和.zshrc在.gitignore中
   echo ".bashrc" >> .gitignore
   echo ".zshrc" >> .gitignore
   ```

2. **定期轮换Hook URL**
   - 建议每3-6个月重新生成Hook
   - 如果怀疑泄露,立即删除并创建新Hook

3. **限制Hook访问**
   - 仅在必要时创建Hook
   - 不使用时及时删除
   - 为不同环境创建独立的Hook

4. **使用环境变量**
   - 不要在脚本中硬编码Hook URL
   - 使用.bashrc或.zshrc存储
   - 团队协作时使用CI/CD的secrets管理

---

## 🆚 与旧方案对比

### ❌ 旧方案 (force-rebuild.sh)

```bash
# 危险操作:
1. 修改源代码 (next.config.ts)
2. 自动commit到main分支
3. 自动push到远程仓库
4. 绕过代码审查流程
```

**风险**:
- 🔴 可能破坏生产代码
- 🔴 绕过团队审查流程
- 🔴 Git历史污染(无意义的commit)
- 🔴 可能触发意外的CI/CD流程

### ✅ 新方案 (trigger-deploy.sh)

```bash
# 安全操作:
1. 使用Vercel官方API
2. 不修改任何代码
3. 不自动push
4. 完全可控的部署流程
```

**优势**:
- ✅ 安全可靠
- ✅ 符合最佳实践
- ✅ 可审计的部署历史
- ✅ 易于集成到CI/CD

---

## 📚 扩展阅读

- [Vercel Deploy Hooks官方文档](https://vercel.com/docs/concepts/git/deploy-hooks)
- [Vercel API参考](https://vercel.com/docs/rest-api)
- [CI/CD集成指南](https://vercel.com/docs/concepts/deployments/overview)

---

## 🤝 贡献

如果你发现任何问题或有改进建议,请:

1. 提交Issue描述问题
2. 提交Pull Request改进脚本
3. 更新本文档

---

**最后更新**: 2025-10-06
**脚本版本**: 2.0 (Deploy Hooks)
**维护者**: Project Team
