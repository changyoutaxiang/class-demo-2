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

### 第一阶段 ✅ 已完成 (2025-10-05)
- [x] 项目四层级结构管理
- [x] 基础CRUD操作
- [x] 看板视图（拖拽）
- [x] 数据持久化
- [x] 工作台页面 - 重点项目展示
- [x] AI进度分析功能
- [x] 项目详情页面
- [x] Dashboard数据统计

**第一阶段成果:**
- 完整的项目管理基础功能
- 支持项目组、项目、任务、子任务四层级管理
- 看板视图支持拖拽排序和状态更新
- 工作台展示重点项目,支持快速访问
- AI智能进度分析,手动触发模式
- 数据持久化到Supabase,支持实时更新

**已知问题修复:**
- ✅ 工作台项目进度计算错误 (使用动态计算)
- ✅ 任务状态值不一致 (统一使用'done'状态)
- ✅ AI分析自动触发导致配额浪费 (改为手动触发)

### 第二阶段 🚧 进行中
- [ ] 艾森豪威尔矩阵 - 本周任务管理
- [ ] 甘特图视图
- [ ] 时间跟踪功能
- [ ] AI项目分解
- [ ] 基础报告统计

### 第三阶段 📋 计划中
- [ ] 日历视图
- [ ] 自然语言任务创建
- [ ] 智能周报/月报生成
- [ ] 高级数据分析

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

## 第二阶段开发计划

### 艾森豪威尔矩阵功能

**功能目标:**
在工作台页面实现艾森豪威尔矩阵(时间管理四象限),帮助用户可视化管理本周任务优先级。

**设计规格:**

#### 1. 数据获取
- 查询今天+未来7天截止的任务(滚动时间窗口)
- 每天自动更新,始终显示未来7天的任务
- 仅包含未完成状态: `todo`, `in_progress`, `blocked`
- 按截止日期升序排列

#### 2. 象限分配规则
```
重要性判断: priority in ['urgent', 'high'] = 重要
紧急性判断:
  - 用户手动标记 (manual_urgency字段优先)
  - 自动判断: 距离截止日期 ≤ 2天 = 紧急

象限分配:
  - do-first (重要且紧急): 立即处理
  - schedule (重要不紧急): 安排时间
  - delegate (不重要但紧急): 考虑委托
  - eliminate (不重要不紧急): 考虑取消
```

#### 3. UI设计
- 2x2网格布局,每个象限独立卡片
- 显示任务名称、所属项目、截止时间
- 支持拖拽在象限间移动(更新紧急性/重要性)
- 每个象限显示任务数量统计
- 使用颜色区分象限优先级

#### 4. 交互功能
- 点击任务跳转到任务详情
- 拖拽任务更新优先级设置
- 支持直接标记任务完成
- 显示任务的预计工时

**技术实现:**
- 复用 `lib/data/workspace.ts` 中的 `getWeekTasksForMatrix()` 函数
- 创建 `WeekTaskMatrix` 组件
- 使用 `@dnd-kit` 实现象限间拖拽
- 集成到工作台页面

**开发优先级:** P0 (第二阶段首要功能)

---

## 联系方式
- GitHub: https://github.com/changyoutaxiang/AI-Project-management
- 维护者: Claude Code

---
最后更新: 2025-10-05
