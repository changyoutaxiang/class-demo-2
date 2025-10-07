# 项目概述

## 项目名称
**个人项目管理系统** (Personal Project Management System)

## 项目目的
一个综合性的项目管理系统,具有 AI 驱动的功能,用于个人和团队的项目、任务、知识库管理。

## 技术栈

### 前端
- **框架**: Next.js 15.5.3 (App Router)
- **UI 库**: React 18, TypeScript 5
- **组件库**: Radix UI + shadcn/ui (New York style)
- **样式**: Tailwind CSS 4
- **状态管理**: 
  - Zustand (全局状态)
  - TanStack Query (服务器状态)
  - Immer (不可变性)

### 后端
- **数据库**: Supabase (PostgreSQL)
- **认证**: Supabase Auth
- **存储**: Supabase Storage
- **安全**: Row Level Security (RLS)

### AI 集成
- **API**: OpenRouter API
- **主模型**: DeepSeek Chat v3.1 (主要)
- **备用模型**: Claude Sonnet 4 (备用)

### 其他工具
- Monaco Editor (代码/Markdown 编辑)
- react-markdown (Markdown 渲染)
- Gantt 图表
- 拖拽功能 (@dnd-kit)

## 系统平台
- **开发平台**: macOS (Darwin)
- **Node.js 版本**: 查看 .nvmrc 文件
- **包管理器**: npm