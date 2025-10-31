# 项目管理仪表板 - 产品需求文档 (PRD)

## 1. 产品概述

**产品名称**: 项目管理仪表板  
**产品类型**: Web 应用  
**核心价值**: 为项目团队提供一个集中化的项目信息管理、任务跟踪和团队协作平台

## 2. 功能模块架构

### 2.1 项目信息模块 (左上区域)

**布局**: 响应式卡片，包含渐变背景 (from-card to-secondary/20)

**数据结构**:
```typescript
interface ProjectInfo {
  name: string;           // 项目名称
  owner: string;          // 负责人姓名
  priority: "high" | "medium" | "low";  // 优先级
  startDate: string;      // 开始日期 (YYYY-MM-DD)
  endDate: string;        // 结束日期 (YYYY-MM-DD)
  budget: string;         // 项目预算
  progress: number;       // 进度百分比 (0-100)
  keyTask?: string;       // 可选的关键任务
}
```

**UI 元素**:
1. **项目标题**: 2xl 字号，粗体
2. **负责人区域**:
   - 头像 (20x20, 圆形, 带 primary/20 外环)
   - 相机图标按钮 (悬停时放大)
   - 负责人名称标签
3. **预算信息**: 与负责人同行，右对齐
4. **进度条**:
   - 进度百分比显示
   - 优先级徽章 (高/中/低)
   - 颜色映射: 
     - high: --priority-high
     - medium: --priority-medium
     - low: --priority-low
5. **时间信息**: 两列网格布局 (开始时间 | 截止时间)
6. **关键任务卡片** (可选):
   - 背景: primary/10
   - 边框: primary/20
   - Pin 图标标识

### 2.2 OKR 模块 (右上区域)

**布局**: 渐变卡片 (from-card to-accent/5)

**数据结构**:
```typescript
interface OKR {
  objective: string;      // 目标
  keyResults: string[];   // 关键结果数组 (通常 3-5 个)
}
```

**UI 元素**:
1. **标题**: Target 图标 + "项目 OKR"
2. **目标区域**: 大号字体显示 Objective
3. **关键结果列表**:
   - 编号圆形徽章 (1, 2, 3...)
   - 结果描述文本
   - TrendingUp 图标
   - 背景: secondary/50
4. **风险提示** (可选):
   - 位置: 模块底部
   - 样式: destructive 警告框
   - AlertTriangle 图标
   - 文本颜色: destructive

### 2.3 任务看板模块

**数据结构**:
```typescript
interface Task {
  id: string;
  title: string;
  assignee: string;
  priority: "high" | "medium" | "low";
  status: "planning" | "in-progress" | "completed";
}
```

**布局**: 三列看板
- Planning (计划中)
- In Progress (进行中)
- Completed (已完成)

**UI 特性**:
- 任务卡片按优先级显示不同颜色边框
- 显示任务标题和负责人
- 自动按状态分类

### 2.4 文档区域模块

**功能**: 分类文档管理

**文档分类**:
1. 技术文档 (Cpu 图标, 蓝色)
2. 进度报告 (TrendingUp 图标, 绿色)
3. 会议纪要 (FileText 图标, 紫色)

**交互元素**:
- 便签纸区域 (可添加快速笔记)
- 文档链接添加按钮

### 2.5 甘特图模块

**数据结构**:
```typescript
interface GanttTask {
  id: string;
  name: string;
  start: number;      // 开始位置百分比
  duration: number;   // 持续时间百分比
  color: string;      // 任务条颜色
}
```

**UI 设计**:
- 时间轴标题 (月份标识: 1月-12月)
- 彩色任务条
- 任务名称标签

### 2.6 团队成员模块

**数据结构**:
```typescript
interface Member {
  id: string;
  name: string;
  currentTasks: string[];  // 当前任务列表
}
```

**UI 元素**:
- 成员头像 (彩色循环背景)
- 成员名称
- 任务计数徽章
- 任务列表 (可滚动)

### 2.7 AI 助手模块

**功能**: 项目管理 AI 问答

**UI 组件**:
1. 聊天显示区域 (滚动)
2. 消息输入框
3. 发送按钮 (Send 图标)
4. 快捷问题按钮区:
   - "项目有哪些风险？"
   - "如何优化进度？"
   - "团队资源如何分配？"

## 3. 设计规范

### 3.1 颜色系统

- 使用 HSL 语义化 tokens
- 支持深色/浅色模式切换
- 关键颜色变量:
  - `--primary`
  - `--secondary`
  - `--accent`
  - `--destructive`
  - `--priority-high/medium/low`

### 3.2 布局规范

- 响应式网格: `lg:grid-cols-2`
- 卡片间距: `gap-6`
- 内边距: `p-6`
- 圆角: `rounded-lg`

### 3.3 字体规范

- 标题: `text-2xl font-bold`
- 正文: `text-sm` 或 `text-base`
- 辅助文本: `text-muted-foreground`

## 4. 技术栈

- **框架**: React + TypeScript
- **构建工具**: Vite
- **样式**: Tailwind CSS
- **UI 组件**: Radix UI (shadcn)
- **图标**: Lucide React
- **路由**: React Router DOM

## 5. 页面路由

- `/` - 主仪表板
- `/404` - 404 页面

## 6. 交互逻辑

- 所有模块使用 props 传递数据
- 响应式布局自动适配移动端
- 优先级通过颜色视觉化
- 进度通过进度条和百分比双重显示

## 7. 数据流示例

### 7.1 项目信息示例数据
```typescript
const projectInfo: ProjectInfo = {
  name: "新产品发布计划",
  owner: "张三",
  priority: "high",
  startDate: "2024-01-01",
  endDate: "2024-06-30",
  budget: "¥500,000",
  progress: 65,
  keyTask: "完成核心功能开发并通过测试"
};
```

### 7.2 OKR 示例数据
```typescript
const okr: OKR = {
  objective: "成功发布新产品并获得市场认可",
  keyResults: [
    "完成产品开发，功能完成度达到 95%",
    "用户满意度评分达到 4.5/5.0",
    "首月获得 10,000 活跃用户"
  ]
};
```

### 7.3 任务示例数据
```typescript
const tasks: Task[] = [
  {
    id: "1",
    title: "设计系统架构",
    assignee: "李四",
    priority: "high",
    status: "completed"
  },
  {
    id: "2",
    title: "开发核心功能",
    assignee: "王五",
    priority: "high",
    status: "in-progress"
  }
];
```

---

**文档版本**: v1.0  
**最后更新**: 2025-10-30  
**维护者**: 项目团队