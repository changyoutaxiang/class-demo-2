# 个人项目管理系统 - 开发指南

## 项目概述
这是一个专为个人使用的智能项目管理Web应用，支持四层级项目结构管理，集成AI功能，提供看板、甘特图等多种视图。

## 核心架构

### 技术栈
- **前端框架**: Next.js 14 (App Router) + TypeScript
- **样式方案**: Tailwind CSS + shadcn/ui
- **状态管理**: Zustand
- **数据库**: Supabase (PostgreSQL)
- **AI集成**: OpenRouter API
- **拖拽库**: @dnd-kit
- **图表库**: Recharts + react-gantt-chart

### 项目结构
```
project-manager/
├── app/                    # Next.js App Router
│   ├── (auth)/            # 认证相关页面
│   ├── (dashboard)/       # 主应用页面
│   │   ├── projects/      # 项目管理
│   │   ├── kanban/        # 看板视图
│   │   ├── gantt/         # 甘特图视图
│   │   ├── calendar/      # 日历视图
│   │   └── reports/       # 报表统计
│   ├── api/               # API路由
│   └── layout.tsx         # 根布局
├── components/            # 可复用组件
│   ├── ui/               # shadcn/ui组件
│   ├── layout/           # 布局组件
│   ├── project/          # 项目相关组件
│   ├── task/             # 任务相关组件
│   └── ai/               # AI功能组件
├── lib/                   # 工具函数和配置
│   ├── supabase/         # Supabase客户端
│   ├── openrouter/       # AI API集成
│   └── utils/            # 通用工具函数
├── hooks/                 # 自定义React hooks
├── store/                 # Zustand状态管理
└── types/                 # TypeScript类型定义
```

## 数据模型

### 层级结构
1. **项目组** (5个固定): AI训战营、团队建设、FSD原子场景、FSD基建、日常项目
2. **项目** (20-30个): 隶属于项目组
3. **任务** (3-10个/项目): 隶属于项目
4. **子任务** (3-5个/任务): 隶属于任务，支持依赖关系

### 核心数据表
- `project_groups` - 项目组
- `projects` - 项目
- `tasks` - 任务
- `subtasks` - 子任务
- `subtask_dependencies` - 子任务依赖
- `tags` - 标签
- `attachments` - 附件
- `time_entries` - 时间记录

## 功能模块

### P0 核心功能（必须实现）
- [x] 项目四层级结构管理
- [x] 基础CRUD操作
- [x] 看板视图（拖拽）
- [x] 数据持久化

### P1 重要功能
- [ ] 甘特图视图
- [ ] 时间跟踪
- [ ] AI项目分解
- [ ] 基础报告统计

### P2 增强功能
- [ ] 日历视图
- [ ] AI进度分析
- [ ] 自然语言交互
- [ ] 智能报告生成

## AI功能设计

### 使用的模型
- **主力模型**: google/gemini-2.5-flash-preview-09-2025 (通过OpenRouter)
  - 1M tokens上下文窗口
  - 更快的响应速度
  - 更经济的成本
- **备用模型**: openai/gpt-5-mini (通过OpenRouter)
  - 高质量的轻量级模型
  - 快速响应,成本低廉
  - 适合作为fallback方案

### AI功能列表
1. **智能项目分解**: 输入项目描述，自动生成任务结构
2. **进度风险分析**: 识别延期风险，提供改进建议
3. **自然语言交互**: 通过自然语言创建和管理任务
4. **智能报告生成**: 自动生成周报/月报

## 开发规范

### 代码风格
- 使用TypeScript严格模式
- 遵循ESLint和Prettier配置
- 组件使用函数式组件 + Hooks
- 优先使用shadcn/ui组件

### 命名规范
- 组件: PascalCase (如 ProjectCard)
- 函数/变量: camelCase (如 getUserProjects)
- 常量: UPPER_SNAKE_CASE (如 MAX_PROJECTS)
- 文件名: kebab-case (如 project-card.tsx)

### Git提交规范
- feat: 新功能
- fix: 修复bug
- docs: 文档更新
- style: 代码格式调整
- refactor: 重构
- test: 测试相关
- chore: 构建/工具相关

## 环境配置

### 环境变量
```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://zdgszsstnijidrcmnoqj.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# OpenRouter
OPENROUTER_API_KEY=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

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000

# 性能优化 (可选)
# 运行时 Zod 类型验证开关
# 默认值: true (启用验证，推荐用于开发和测试环境)
# 生产环境如需优化性能可设置为 false，但会降低运行时类型安全性
# ENABLE_RUNTIME_VALIDATION=false
```

### 开发命令
```bash
# 安装依赖
npm install

# 开发服务器
npm run dev

# 构建
npm run build

# 类型检查
npm run type-check

# 代码格式化
npm run format

# 代码检查
npm run lint
```

## 部署说明

### Vercel部署
1. 推送代码到GitHub仓库
2. 在Vercel导入项目
3. 配置环境变量
4. 部署

### GitHub仓库
https://github.com/changyoutaxiang/AI-Project-management.git

## 性能要求
- 首屏加载 < 2秒
- API响应 < 500ms
- AI功能响应 < 10秒
- 拖拽操作流畅无卡顿

## 安全注意事项
- API密钥必须存储在环境变量中
- 使用Supabase RLS保护数据
- 前端不暴露敏感信息
- AI请求需要速率限制

## 测试策略
- 单元测试: Jest + React Testing Library
- E2E测试: Playwright
- 性能测试: Lighthouse CI

## 常见问题

### Q: 如何添加新的项目组？
A: 项目组是固定的5个，在代码中硬编码，不支持动态添加。

### Q: 任务状态有哪些？
A: 规划中、待办、进行中、已完成、阻塞中、搁置中

### Q: 如何处理子任务依赖？
A: 使用subtask_dependencies表管理依赖关系，支持四种依赖类型。

## 联系方式
- GitHub: https://github.com/changyoutaxiang/AI-Project-management
- 维护者: Claude Code

---
