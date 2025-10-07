# 个人项目管理系统 📊

> **A comprehensive AI-powered project management system**

基于 Next.js 15 + TypeScript + Supabase 构建的全功能项目管理平台，集成AI智能分析能力。

---

## ✨ 核心特性

- 🎯 **项目管理**: 多层级项目组织（项目组 → 项目 → 任务 → 子任务）
- 📋 **看板视图**: 拖拽式任务管理，支持6种状态
- 📊 **甘特图**: 时间轴可视化，依赖关系管理
- 📝 **知识库**: Markdown编辑器，版本控制，模板系统
- 💰 **预算跟踪**: 项目成本管理，预算vs实际对比
- 🤖 **AI助手**:
  - 智能项目生成
  - 任务自动分解
  - 进度分析和风险预警
  - 周报生成
  - 智能问答
- 👥 **协作功能**: 成员管理、评论、通知（规划中）
- 🎨 **主题系统**: 深色/浅色主题，自定义配色

---

## 🚀 快速开始

### 环境要求

- **Node.js**: 20.11.0 或更高版本
- **npm**: 10.0.0 或更高版本
- **Supabase**: 项目账号

### 安装步骤

```bash
# 1. 克隆仓库
git clone <repository-url>
cd project-manager

# 2. 安装依赖
npm install

# 3. 配置环境变量
cp .env.example .env.local

# 编辑 .env.local，填入以下信息:
# - NEXT_PUBLIC_SUPABASE_URL
# - NEXT_PUBLIC_SUPABASE_ANON_KEY
# - SUPABASE_SERVICE_ROLE_KEY
# - OPENROUTER_API_KEY

# 4. 设置Supabase Storage
npm run setup-storage

# 5. 启动开发服务器
npm run dev
```

访问 http://localhost:3000

### 创建测试用户

```bash
npm run create-test-user
```

---

## 📖 开发文档

### 新开发者必读

1. **[CLAUDE.md](./CLAUDE.md)** - 项目架构和开发指南
   - 技术栈说明
   - 项目结构
   - 开发规范
   - API路由模式
   - 已知问题

2. **[优化进度追踪](./claudedocs/OPTIMIZATION-PROGRESS.md)** - 🌟 当前优化任务
   - 本周聚焦任务
   - 关键指标仪表盘
   - 详细修复步骤

3. **[快速开始指南](./claudedocs/QUICK-START.md)** - 5分钟上手
   - 每日工作流
   - 常用命令
   - 快速问题解决

### 项目健康报告

- **[健康评估报告](./claudedocs/health-check-report.md)** - 完整的8维度评估
- **[关键问题补充](./claudedocs/critical-issues-supplement.md)** - 高危安全风险
- **[改进路线图](./claudedocs/improvement-roadmap.md)** - 12周详细规划

---

## 🛠️ 常用命令

### 开发
```bash
npm run dev              # 启动开发服务器
npm run build            # 生产构建
npm start                # 启动生产服务器
npm run lint             # 代码检查
```

### 数据库
```bash
# 重新生成TypeScript类型定义
npx supabase gen types typescript \
  --project-id zdgszsstnijidrcmnoqj \
  > lib/supabase/database.types.ts
```

### 测试（待建立）
```bash
npm run test             # 单元测试
npm run test:e2e         # E2E测试
npm run test:coverage    # 覆盖率报告
```

### 健康检查
```bash
./scripts/check-health.sh  # 运行完整健康检查
```

---

## 📊 当前状态

**最后体检日期**: 2025-10-06

| 维度 | 评分 | 状态 |
|-----|------|------|
| 架构设计 | 85/100 | ✅ 良好 |
| 代码质量 | 62/100 | ⚠️ 需改进 |
| 性能优化 | 78/100 | ✅ 良好 |
| 安全性 | 82/100 | ✅ 良好 |
| 数据库 | 75/100 | ✅ 良好 |
| 依赖管理 | 88/100 | ✅ 优秀 |
| 测试覆盖 | 0/100 | ❌ 严重不足 |
| 文档完整 | 70/100 | ⚠️ 需改进 |

**综合健康度**: **68/100** ⚠️ 需要改进

**当前问题**:
- 🔴 801个ESLint警告
- 🔴 377个TypeScript错误
- 🔴 0%测试覆盖率
- 🔴 1个高危安全漏洞（xlsx）

**改进目标**:
- Week 2: 健康度提升至75分
- Week 4: 健康度提升至80分
- Week 12: 健康度提升至85分+

---

## 🏗️ 技术栈

**Frontend**:
- Next.js 15.5.3 (App Router)
- React 18.3.1
- TypeScript 5
- Tailwind CSS 4
- shadcn/ui + Radix UI

**Backend**:
- Supabase (PostgreSQL + Auth + Storage + RLS)
- Next.js API Routes (58个端点)

**State Management**:
- Zustand (全局状态)
- TanStack Query (服务器状态)
- Immer (不可变更新)

**AI Integration**:
- OpenRouter API
- DeepSeek Chat v3.1 (主模型)
- Claude Sonnet 4 (备用模型)

**UI Components**:
- Monaco Editor (代码编辑)
- react-markdown (Markdown渲染)
- Gantt Task React (甘特图)
- @dnd-kit (拖拽)
- Recharts (图表)

---

## 📁 项目结构

```
project-manager/
├── app/                    # Next.js 15 App Router
│   ├── (auth)/            # 认证页面
│   ├── (dashboard)/       # 主应用页面
│   │   ├── workspace/     # 工作台（主页）
│   │   ├── projects/      # 项目管理
│   │   ├── kanban/        # 看板视图
│   │   ├── notebooks/     # 知识库
│   │   ├── ai/           # AI助手
│   │   ├── budgets/      # 预算管理
│   │   └── settings/     # 设置
│   └── api/              # API路由 (58个)
├── components/           # React组件 (27个目录)
├── lib/                 # 业务逻辑
│   ├── supabase/        # 数据库客户端
│   ├── ai/              # AI集成
│   ├── stores/          # Zustand状态
│   └── services/        # 业务服务
├── supabase/            # 数据库
│   ├── schema.sql       # Schema定义
│   └── migrations/      # 迁移文件 (54个)
├── scripts/             # 工具脚本
├── claudedocs/          # 📚 项目文档和优化指南
└── types/               # TypeScript类型定义
```

---

## 🤝 贡献指南

### 开始优化之前

1. **阅读文档**:
   ```bash
   cat CLAUDE.md  # 了解项目架构
   cat claudedocs/QUICK-START.md  # 了解工作流程
   ```

2. **运行健康检查**:
   ```bash
   ./scripts/check-health.sh
   ```

3. **选择任务**:
   - 打开 `claudedocs/OPTIMIZATION-PROGRESS.md`
   - 从"本周聚焦"选择未分配的任务

### 提交代码

```bash
# 1. 创建特性分支
git checkout -b fix/typescript-errors

# 2. 进行修改

# 3. 运行检查
npm run lint
npx tsc --noEmit
npm run build

# 4. 提交
git add .
git commit -m "fix: 修复认证相关TypeScript错误

- 修复middleware.ts类型错误
- 修复lib/supabase/client.ts类型问题
- 重新生成database.types.ts

进度: TypeScript错误 377 → 325 (-52)"

# 5. 推送
git push origin fix/typescript-errors
```

---

## 🎯 当前优化重点

**本周聚焦** (2025-10-06 ~ 10-12):
1. ✅ 启用运行时数据校验
2. ✅ 删除force-rebuild.sh
3. ✅ 实施日志脱敏
4. ✅ 修复AI降级逻辑
5. ✅ 修复关键TypeScript错误
6. ✅ 替换xlsx库
7. ✅ 添加Node版本约束

**查看完整计划**: [OPTIMIZATION-PROGRESS.md](./claudedocs/OPTIMIZATION-PROGRESS.md)

---

## 📄 License

MIT

---

## 📞 联系方式

- **问题反馈**: 请在Issues中提交
- **优化进度**: 查看 `claudedocs/OPTIMIZATION-PROGRESS.md`
- **技术文档**: 查看 `CLAUDE.md`

---

**最后更新**: 2025-10-06
