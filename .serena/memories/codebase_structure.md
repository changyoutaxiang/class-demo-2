# 代码库结构

## 目录组织

```
project-manager/
├── app/                    # Next.js 15 App Router
│   ├── (auth)/            # 认证页面 (login, register)
│   ├── (dashboard)/       # 主应用页面
│   │   ├── workspace/     # 主工作区 (所有视图)
│   │   ├── projects/      # 项目管理
│   │   ├── kanban/        # 看板视图
│   │   ├── notebooks/     # 知识库
│   │   ├── ai/           # AI 助手聊天
│   │   ├── budgets/      # 预算跟踪
│   │   ├── files/        # 文件管理
│   │   ├── templates/    # 项目模板
│   │   └── settings/     # 用户设置
│   ├── api/              # API 路由 (58 个端点)
│   │   ├── ai/          # AI 相关端点 (15+)
│   │   ├── projects/    # 项目 CRUD
│   │   ├── tasks/       # 任务管理
│   │   ├── notebooks/   # 笔记本系统
│   │   └── budgets/     # 预算管理
│   ├── layout.tsx        # 根布局 (深色主题, 认证提供者)
│   └── globals.css       # 全局样式
├── components/           # React 组件 (27 个目录)
│   ├── ui/              # shadcn/ui 基础组件
│   ├── layout/          # 布局组件
│   ├── projects/        # 项目相关组件
│   ├── kanban/          # 看板组件
│   ├── ai/              # AI 功能组件
│   ├── notebook/        # 笔记本编辑器
│   └── task/            # 任务组件
├── lib/                 # 业务逻辑和工具 (19 个目录)
│   ├── supabase/        # Supabase 客户端
│   ├── ai/              # AI 集成
│   ├── stores/          # Zustand stores
│   ├── services/        # 业务逻辑服务
│   ├── utils/           # 工具函数
│   ├── validations/     # Zod schemas
│   └── constants/       # 应用常量
├── supabase/            # 数据库 schema 和迁移
│   ├── schema.sql       # 主数据库 schema
│   ├── migrations/      # 54 个迁移文件
│   └── functions/       # Supabase Edge Functions
├── types/               # TypeScript 类型定义
├── hooks/               # 自定义 React hooks
├── middleware.ts        # Next.js 中间件 (认证, JWT 验证)
└── next.config.ts       # Next.js 配置

## 文件命名约定
- 组件文件: PascalCase (`ProjectCard.tsx`)
- 工具文件: kebab-case (`data-import.ts`)
- 类型文件: kebab-case (`database.types.ts`)
- API 路由: kebab-case (`route.ts` in folders)

## 导入路径别名
- `@/`: 项目根目录
- 示例: `import { Button } from '@/components/ui/button'`