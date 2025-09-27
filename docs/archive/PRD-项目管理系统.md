# 个人项目管理系统 - 产品需求文档（PRD）

## 文档信息
- **产品名称**: 个人项目管理系统（Personal Project Manager）
- **版本**: v1.0
- **文档版本**: 1.0
- **创建日期**: 2025-09-20
- **产品经理**: [Claude Code]
- **开发团队**: [Claude Code]

---

## 1. 产品概述

### 1.1 产品愿景
打造一款专为个人使用的智能项目管理Web应用，通过AI原生功能和专业的可视化界面，帮助用户高效管理工作项目，提升项目执行效率和完成质量。

### 1.2 产品目标
- **主要目标**: 提供一套完整的个人项目管理解决方案，支持项目全生命周期管理
- **次要目标**: 通过AI功能降低项目管理复杂度，提升决策质量
- **长期目标**: 成为个人生产力提升的核心工具

### 1.3 目标用户群体
- **主要用户**: 需要管理多个工作项目的个人用户
- **使用场景**: MacBook Pro 16英寸，单机使用
- **用户特征**: 具备一定项目管理经验，追求高效工作方式

### 1.4 核心价值主张
- **层级化管理**: 四层结构清晰组织项目信息
- **AI原生功能**: 智能项目分解、进度分析、自然语言交互
- **专业可视化**: 看板、甘特图、日历多视图支持
- **数据驱动**: 时间跟踪、进度统计、智能报告

### 1.5 市场背景和机会
- 个人项目管理工具市场需求持续增长
- 现有工具缺乏AI原生功能和个性化定制
- 专业用户对高信息密度界面的需求

---

## 2. 功能需求

### 2.1 核心功能列表

#### 2.1.1 项目层级管理
- **项目组管理**: 5个固定项目组的管理
- **项目管理**: 项目的CRUD操作和状态管理
- **任务管理**: 任务的创建、编辑、删除和状态变更
- **子任务管理**: 子任务的管理和依赖关系维护

#### 2.1.2 可视化视图
- **看板视图**: 四状态看板展示和拖拽操作
- **甘特图**: 项目和任务级别的时间线管理
- **日历视图**: 基于时间的任务展示
- **仪表盘**: 项目进度和统计信息概览

#### 2.1.3 AI原生功能
- **智能项目分解**: 基于自然语言的项目分解
- **智能进度分析**: 项目风险识别和建议
- **自然语言交互**: 语音/文本创建和管理任务
- **智能报告生成**: 自动化周报/月报生成

#### 2.1.4 数据管理
- **文件附件**: 项目相关文件的上传和管理
- **标签系统**: 灵活的标签分类
- **时间跟踪**: 预估时间vs实际时间统计
- **数据备份**: 每日自动备份机制

### 2.2 详细功能描述

#### 2.2.1 项目层级结构

**项目组（固定5个）**
- AI训战营
- 团队建设
- FSD原子场景
- FSD基建
- 日常项目

**层级关系规则**
```
项目组 (5个固定)
├── 项目 (20-30个)
    ├── 任务 (3-10个/项目)
        ├── 子任务 (3-5个/任务)
```

**约束条件**
- 项目不能在项目组间移动
- 子任务必须依附于任务
- 支持任务/子任务的升降级操作
- 支持子任务间的依赖关系设置

#### 2.2.2 项目状态管理

**项目状态**
- 规划中 (Planning)
- 进行中 (In Progress)
- 已完成 (Completed)
- 已归档 (Archived)

**项目属性**
- 项目名称
- 项目描述
- 项目目标
- 负责人
- 开始时间
- 预计完成时间
- 实际完成时间
- 项目优先级
- 项目标签
- 项目文档 URL

#### 2.2.3 任务管理

**任务状态**
- 规划中 (Planning)
- 待办 (To Do)
- 进行中 (In Progress)
- 已完成 (Done)
- 阻塞中 (Blocked)
- 搁置中（Pending）

**任务属性**
- 任务标题
- 任务描述
- 负责人
- 优先级
- 开始时间
- 截止时间
- 预估工时
- 实际工时
- 任务标签
- 文档链接URL

### 2.3 用户故事（User Story）

#### 2.3.1 项目管理相关

**US001**: 作为用户，我希望能够在指定项目组下创建新项目，以便组织我的工作内容
- **验收标准**:
  - 能够选择5个项目组中的任意一个
  - 能够填写项目基本信息
  - 项目创建后自动设置为"规划中"状态

**US002**: 作为用户，我希望能够使用项目模板快速创建项目，以便提高创建效率
- **验收标准**:
  - 能够选择预设的项目模板
  - 模板包含常见的任务结构
  - 可以修改模板生成的内容

**US003**: 作为用户，我希望能够设置项目的各种属性，以便更好地管理项目
- **验收标准**:
  - 能够设置项目目标、负责人、时间等
  - 能够为项目添加标签
  - 能够设置项目优先级

#### 2.3.2 任务管理相关

**US004**: 作为用户，我希望能够在项目下创建任务，以便分解项目工作
- **验收标准**:
  - 能够为任务设置标题和描述
  - 能够设置任务的时间和优先级
  - 能够上传任务相关附件

**US005**: 作为用户，我希望能够为任务创建子任务，以便进一步分解工作
- **验收标准**:
  - 能够在任务下创建多个子任务
  - 能够设置子任务间的依赖关系
  - 能够将子任务升级为任务

**US006**: 作为用户，我希望能够通过拖拽方式调整任务状态，以便快速更新进度
- **验收标准**:
  - 支持在看板视图中拖拽任务
  - 状态变更实时保存
  - 状态变更记录在历史中

#### 2.3.3 可视化视图相关

**US007**: 作为用户，我希望能够通过看板视图查看任务状态，以便快速了解项目进展
- **验收标准**:
  - 四个状态列清晰显示
  - 任务卡片显示关键信息
  - 支持拖拽操作

**US008**: 作为用户，我希望能够通过甘特图查看项目时间线，以便进行时间规划
- **验收标准**:
  - 项目级甘特图显示所有任务
  - 任务级甘特图显示子任务
  - 支持拖拽调整时间

**US009**: 作为用户，我希望能够通过日历视图查看任务安排，以便管理日程
- **验收标准**:
  - 按日/周/月显示任务
  - 显示任务的开始和截止时间
  - 支持直接在日历上创建任务

#### 2.3.4 AI功能相关

**US010**: 作为用户，我希望能够通过自然语言创建项目，让AI自动分解任务
- **验收标准**:
  - 能够输入项目背景和目标
  - AI能够生成合理的任务分解
  - 用户可以编辑AI生成的内容

**US011**: 作为用户，我希望AI能够分析项目进度并提供建议，以便改进管理
- **验收标准**:
  - AI能够识别项目风险
  - 能够预警可能的延期
  - 提供具体的改进建议

**US012**: 作为用户，我希望能够通过自然语言快速操作，以便提高效率
- **验收标准**:
  - 支持自然语言输入创建任务
  - 支持自然语言命令操作
  - 能够理解复杂的操作意图

#### 2.3.5 报告和统计相关

**US013**: 作为用户，我希望能够查看项目的时间统计，以便了解时间使用情况
- **验收标准**:
  - 显示预估时间vs实际时间
  - 按项目、任务分组统计
  - 提供时间分布图表

**US014**: 作为用户，我希望能够自动生成项目报告，以便汇报工作
- **验收标准**:
  - 自动生成周报/月报
  - 包含项目进度和关键指标
  - 支持导出为PDF/Word格式

### 2.4 功能优先级排序

#### P0 (核心功能，必须实现)
1. 项目层级结构管理
2. 基础CRUD操作
3. 看板视图
4. 基础数据存储

#### P1 (重要功能，优先实现)
1. 甘特图视图
2. 时间跟踪
3. AI项目分解功能
4. 基础报告统计

#### P2 (增强功能，后续实现)
1. 日历视图
2. AI进度分析
3. 自然语言交互
4. 高级报告功能

#### P3 (优化功能，有时间则实现)
1. 项目模板
2. 高级AI功能
3. 界面个性化设置
4. 数据导入导出

### 2.5 功能依赖关系

```mermaid
graph TD
    A[项目层级结构] --> B[基础CRUD操作]
    B --> C[看板视图]
    B --> D[甘特图视图]
    B --> E[时间跟踪]
    C --> F[AI项目分解]
    E --> G[报告统计]
    F --> H[AI进度分析]
    G --> I[智能报告生成]
    H --> I
```

---

## 3. 用户界面和体验

### 3.1 整体界面设计原则

#### 3.1.1 设计理念
- **专业仪表盘风格**: 采用深色主题，高对比度设计
- **高信息密度**: 最大化屏幕利用率，减少滚动操作
- **固定布局**: 提供稳定的操作体验
- **响应式设计**: 适配MacBook Pro 16英寸屏幕

#### 3.1.2 色彩系统
- **主色调**: 深蓝色 (#1e293b)
- **辅助色**: 灰色系 (#64748b, #475569)
- **强调色**: 蓝色 (#3b82f6)、绿色 (#10b981)、红色 (#ef4444)、橙色 (#f59e0b)
- **背景色**: 深灰色 (#0f172a)

#### 3.1.3 字体系统
- **主字体**: Inter, -apple-system, BlinkMacSystemFont
- **代码字体**: 'Fira Code', 'Consolas', monospace
- **字体大小**: 12px (小), 14px (正文), 16px (标题), 18px+ (大标题)

### 3.2 页面布局设计

#### 3.2.1 主布局结构
```
┌─────────────────────────────────────────────────────────┐
│ Header (60px)                                           │
├─────────────────────────────────────────────────────────┤
│ Sidebar │ Main Content Area                             │
│ (280px) │                                               │
│         │                                               │
│         │                                               │
│         │                                               │
│         │                                               │
│         │                                               │
└─────────────────────────────────────────────────────────┘
```

#### 3.2.2 Header设计
- **高度**: 60px
- **内容**: Logo、搜索框、AI助手按钮、用户头像
- **功能**: 全局搜索、快速访问、AI交互入口

#### 3.2.3 Sidebar设计
- **宽度**: 280px
- **内容**: 项目组导航、快速操作、最近访问
- **功能**: 项目切换、状态筛选、快捷操作

#### 3.2.4 主内容区设计
- **宽度**: 自适应 (1920px - 280px = 1640px)
- **内容**: 根据当前视图显示内容
- **功能**: 主要工作区域

### 3.3 核心页面设计

#### 3.3.1 仪表盘页面
```
┌─────────────────────────────────────────────────────────┐
│ 项目概览卡片区 (4个卡片，每个400x120px)                    │
├─────────────────────────────────────────────────────────┤
│ 图表区域                                                │
│ ┌─────────────────┐ ┌─────────────────┐                │
│ │ 项目进度图表     │ │ 时间分布图表     │                │
│ │ (800x300px)     │ │ (800x300px)     │                │
│ └─────────────────┘ └─────────────────┘                │
├─────────────────────────────────────────────────────────┤
│ 最近任务列表 (1600x200px)                              │
└─────────────────────────────────────────────────────────┘
```

#### 3.3.2 看板视图页面
```
┌─────────────────────────────────────────────────────────┐
│ 筛选工具栏 (高度40px)                                    │
├─────────────────────────────────────────────────────────┤
│ 看板列                                                  │
│ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐                  │
│ │待办  │ │进行中│ │已完成│ │阻塞中│                  │
│ │      │ │      │ │      │ │      │                  │
│ │ 任务 │ │ 任务 │ │ 任务 │ │ 任务 │                  │
│ │ 卡片 │ │ 卡片 │ │ 卡片 │ │ 卡片 │                  │
│ │      │ │      │ │      │ │      │                  │
│ └──────┘ └──────┘ └──────┘ └──────┘                  │
└─────────────────────────────────────────────────────────┘
```

#### 3.3.3 甘特图视图页面
```
┌─────────────────────────────────────────────────────────┐
│ 工具栏 (高度40px) - 时间范围选择、缩放控制                │
├─────────────────────────────────────────────────────────┤
│ 甘特图主体                                              │
│ ┌─────────┐┌─────────────────────────────────────────┐  │
│ │任务列表 ││ 时间轴图表                               │  │
│ │(400px) ││ (1200px)                               │  │
│ │         ││                                       │  │
│ │         ││ ████████████                          │  │
│ │         ││   ████████                            │  │
│ │         ││     ██████                            │  │
│ └─────────┘└─────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
```

### 3.4 交互设计要求

#### 3.4.1 拖拽交互
- **看板拖拽**: 支持任务卡片在列间拖拽
- **甘特图拖拽**: 支持时间条的拖拽调整
- **优先级拖拽**: 支持任务优先级的拖拽排序
- **反馈机制**: 提供拖拽过程中的视觉反馈

#### 3.4.2 快捷操作
- **键盘快捷键**:
  - Cmd+N: 新建任务
  - Cmd+E: 编辑当前任务
  - Cmd+D: 删除当前任务
  - Cmd+/: 显示快捷键帮助
- **右键菜单**: 提供上下文相关的操作选项
- **批量操作**: 支持多选和批量状态变更

#### 3.4.3 响应式反馈
- **加载状态**: 数据加载时显示骨架屏
- **成功反馈**: 操作成功时显示toast提示
- **错误处理**: 操作失败时显示详细错误信息
- **实时更新**: 数据变更时实时更新界面

### 3.5 AI交互界面设计

#### 3.5.1 AI助手面板
- **位置**: 右侧滑出式面板，宽度400px
- **内容**: 对话界面、快速操作按钮、建议列表
- **交互**: 支持文本输入

#### 3.5.2 智能分解界面
- **触发**: 新建项目时的可选步骤
- **输入区**: 多行文本框，输入项目背景和目标
- **输出区**: AI生成的任务分解结果，支持编辑
- **操作**: 确认、重新生成、手动调整

#### 3.5.3 自然语言命令
- **输入方式**: 全局搜索框、AI面板、语音输入
- **命令示例**:
  - "创建一个名为XX的任务，分配给张三，下周五截止"
  - "显示本周所有阻塞的任务"
  - "将任务A的优先级设为高"

---

## 4. 技术要求

### 4.1 技术栈选择

#### 4.1.1 前端技术栈
- **框架**: Next.js 14 (App Router)
- **语言**: TypeScript
- **样式**: Tailwind CSS
- **UI组件**: shadcn/ui
- **状态管理**: Zustand
- **拖拽功能**: @dnd-kit
- **图表库**: Recharts + react-gantt-chart
- **表单处理**: React Hook Form + Zod
- **HTTP客户端**: Axios

#### 4.1.2 后端技术栈
- **数据库**: Supabase (PostgreSQL)
- **API**: Supabase REST API + RPC
- **文件存储**: Supabase Storage
- **实时功能**: Supabase Realtime

#### 4.1.3 AI集成
- **API服务**: OpenRouter API
- **模型**: GPT-5 (或最新可用版本)
- **功能**: 项目分解、进度分析、自然语言处理

### 4.2 性能要求

#### 4.2.1 响应时间要求
- **页面首屏加载**: < 2秒
- **页面切换**: < 500ms
- **API响应**: < 1秒
- **AI功能响应**: < 10秒

#### 4.2.2 并发处理
- **单用户使用**: 无并发要求
- **数据一致性**: 确保本地数据与远程数据同步
- **离线缓存**: 基础数据本地缓存

#### 4.2.3 数据量处理
- **项目数量**: 支持30个项目
- **任务数量**: 每项目10个任务，总计300个任务
- **子任务数量**: 每任务5个子任务，总计1500个子任务
- **历史数据**: 支持2年历史数据存储

### 4.3 安全要求

#### 4.3.1 数据安全
- **数据加密**: 敏感数据传输和存储加密
- **API安全**: 使用Supabase RLS (Row Level Security)
- **输入验证**: 前后端数据验证
- **SQL注入防护**: 使用参数化查询

#### 4.3.2 AI安全
- **API密钥管理**: 安全存储OpenRouter API密钥

### 4.4 兼容性要求

#### 4.4.1 浏览器支持
- **主要浏览器**: Chrome 100+,
- **目标浏览器**: 主要使用Chrome
- **响应式**: 适配MacBook Pro 16英寸 (3072×1920)

#### 4.4.2 系统要求
- **操作系统**: macOS 12+
- **设备**: MacBook Pro 16英寸
- **网络**: 稳定的互联网连接 (AI功能需要)

### 4.5 集成需求

#### 4.5.1 数据备份
- **自动备份**: 每日自动备份到Supabase
- **手动备份**: 支持手动导出数据
- **备份格式**: JSON格式
- **恢复功能**: 支持从备份恢复数据

#### 4.5.2 第三方集成预留
- **日历集成**: 预留与系统日历集成接口
- **文件同步**: 预留与云存储服务集成
- **通知系统**: 预留与通知服务集成

---

## 5. 数据需求

### 5.1 数据模型设计

#### 5.1.1 核心实体关系图

```mermaid
erDiagram
    PROJECT_GROUP ||--o{ PROJECT : contains
    PROJECT ||--o{ TASK : contains
    TASK ||--o{ SUBTASK : contains
    TASK ||--o{ TIME_ENTRY : tracks
    SUBTASK ||--o{ TIME_ENTRY : tracks
    PROJECT ||--o{ ATTACHMENT : has
    TASK ||--o{ ATTACHMENT : has
    SUBTASK ||--o{ ATTACHMENT : has
    PROJECT ||--o{ TAG : tagged_with
    TASK ||--o{ TAG : tagged_with
    SUBTASK }o--o{ SUBTASK : depends_on

    PROJECT_GROUP {
        string id PK
        string name
        string description
        timestamp created_at
        timestamp updated_at
    }

    PROJECT {
        string id PK
        string project_group_id FK
        string name
        text description
        text goals
        string owner
        string status
        string priority
        date start_date
        date estimated_end_date
        date actual_end_date
        timestamp created_at
        timestamp updated_at
    }

    TASK {
        string id PK
        string project_id FK
        string name
        text description
        string status
        string priority
        string owner
        integer estimated_hours
        integer actual_hours
        date start_date
        date due_date
        timestamp created_at
        timestamp updated_at
    }

    SUBTASK {
        string id PK
        string task_id FK
        string name
        text description
        string status
        string priority
        string owner
        integer estimated_hours
        integer actual_hours
        date start_date
        date due_date
        timestamp created_at
        timestamp updated_at
    }
```

#### 5.1.2 详细数据表结构

**项目组表 (project_groups)**
```sql
CREATE TABLE project_groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

**项目表 (projects)**
```sql
CREATE TABLE projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_group_id UUID REFERENCES project_groups(id) ON DELETE CASCADE,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    goals TEXT,
    owner VARCHAR(100),
    status VARCHAR(20) DEFAULT 'planning' CHECK (status IN ('planning', 'in_progress', 'completed', 'archived')),
    priority VARCHAR(10) DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
    start_date DATE,
    estimated_end_date DATE,
    actual_end_date DATE,
    progress_percentage INTEGER DEFAULT 0 CHECK (progress_percentage >= 0 AND progress_percentage <= 100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

**任务表 (tasks)**
```sql
CREATE TABLE tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    status VARCHAR(20) DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done', 'blocked')),
    priority VARCHAR(10) DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
    owner VARCHAR(100),
    estimated_hours INTEGER DEFAULT 0,
    actual_hours INTEGER DEFAULT 0,
    start_date DATE,
    due_date DATE,
    position INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

**子任务表 (subtasks)**
```sql
CREATE TABLE subtasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    status VARCHAR(20) DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done', 'blocked')),
    priority VARCHAR(10) DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
    owner VARCHAR(100),
    estimated_hours INTEGER DEFAULT 0,
    actual_hours INTEGER DEFAULT 0,
    start_date DATE,
    due_date DATE,
    position INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

**子任务依赖关系表 (subtask_dependencies)**
```sql
CREATE TABLE subtask_dependencies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    predecessor_id UUID REFERENCES subtasks(id) ON DELETE CASCADE,
    successor_id UUID REFERENCES subtasks(id) ON DELETE CASCADE,
    dependency_type VARCHAR(20) DEFAULT 'finish_to_start' CHECK (dependency_type IN ('finish_to_start', 'start_to_start', 'finish_to_finish', 'start_to_finish')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(predecessor_id, successor_id)
);
```

**标签表 (tags)**
```sql
CREATE TABLE tags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(50) NOT NULL UNIQUE,
    color VARCHAR(7) DEFAULT '#3b82f6',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

**项目标签关联表 (project_tags)**
```sql
CREATE TABLE project_tags (
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    tag_id UUID REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (project_id, tag_id)
);
```

**任务标签关联表 (task_tags)**
```sql
CREATE TABLE task_tags (
    task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
    tag_id UUID REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (task_id, tag_id)
);
```

**时间记录表 (time_entries)**
```sql
CREATE TABLE time_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
    subtask_id UUID REFERENCES subtasks(id) ON DELETE CASCADE,
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE,
    duration_minutes INTEGER,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CHECK ((task_id IS NOT NULL AND subtask_id IS NULL) OR (task_id IS NULL AND subtask_id IS NOT NULL))
);
```

**附件表 (attachments)**
```sql
CREATE TABLE attachments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
    subtask_id UUID REFERENCES subtasks(id) ON DELETE CASCADE,
    filename VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    file_size BIGINT,
    mime_type VARCHAR(100),
    uploaded_by VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CHECK (
        (project_id IS NOT NULL AND task_id IS NULL AND subtask_id IS NULL) OR
        (project_id IS NULL AND task_id IS NOT NULL AND subtask_id IS NULL) OR
        (project_id IS NULL AND task_id IS NULL AND subtask_id IS NOT NULL)
    )
);
```

### 5.2 数据存储要求

#### 5.2.1 数据库配置
- **数据库类型**: PostgreSQL 15+
- **存储空间**: 初期1GB，可扩展至10GB
- **备份策略**: 每日自动备份，保留30天
- **数据保留**: 项目数据永久保留，日志数据保留1年

#### 5.2.2 索引优化
```sql
-- 性能优化索引
CREATE INDEX idx_projects_group_id ON projects(project_group_id);
CREATE INDEX idx_projects_status ON projects(status);
CREATE INDEX idx_tasks_project_id ON tasks(project_id);
CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_subtasks_task_id ON subtasks(task_id);
CREATE INDEX idx_time_entries_task_id ON time_entries(task_id);
CREATE INDEX idx_time_entries_subtask_id ON time_entries(subtask_id);

-- 复合索引
CREATE INDEX idx_tasks_project_status ON tasks(project_id, status);
CREATE INDEX idx_subtasks_task_status ON subtasks(task_id, status);
```

#### 5.2.3 数据验证规则
- **项目名称**: 2-200字符，不能为空
- **任务名称**: 2-200字符，不能为空
- **日期验证**: 开始日期不能晚于结束日期
- **时间验证**: 预估时间和实际时间必须为非负数
- **状态验证**: 只能为预定义的状态值
- **依赖关系**: 不能创建循环依赖

### 5.3 数据分析需求

#### 5.3.1 实时统计指标
- **项目完成率**: 按项目组、时间维度统计
- **任务状态分布**: 各状态任务数量和占比
- **时间使用效率**: 预估时间vs实际时间对比
- **逾期任务统计**: 逾期任务数量和影响分析

#### 5.3.2 报表数据需求
- **周报数据**: 本周完成的任务、时间统计、进度对比
- **月报数据**: 本月项目进展、关键成果、问题总结
- **项目总结**: 项目完成情况、时间分析、经验教训

#### 5.3.3 AI分析数据
- **项目历史数据**: 用于AI学习项目模式
- **时间估算数据**: 用于AI优化时间预测
- **任务分解模式**: 用于AI改进分解算法

### 5.4 隐私和合规要求

#### 5.4.1 数据隐私
- **个人信息保护**: 用户信息本地存储，不上传到AI服务
- **数据匿名化**: 发送给AI的数据去除个人标识信息
- **访问控制**: 仅用户本人可访问数据

#### 5.4.2 数据安全
- **传输加密**: HTTPS/TLS 1.3加密传输
- **存储加密**: Supabase原生加密存储
- **备份加密**: 备份文件加密存储
- **密钥管理**: API密钥安全存储和轮换

---

## 6. API设计

### 6.1 API架构设计

#### 6.1.1 API设计原则
- **RESTful设计**: 遵循REST API设计规范
- **资源导向**: 以资源为中心的API设计
- **统一响应格式**: 标准化的响应数据结构
- **错误处理**: 统一的错误码和错误信息
- **版本控制**: 支持API版本管理

#### 6.1.2 API基础信息
- Supabase 参数，Openrouter 参数，Github 参数，访问'/Users/wangdong/Desktop/项目管理 new/参数临时存储.md'

### 6.2 核心API接口

#### 6.2.1 项目组管理API

**获取所有项目组**
```
GET /project_groups
Response:
{
    "data": [
        {
            "id": "uuid",
            "name": "AI训战营",
            "description": "AI相关训练营项目",
            "display_order": 1,
            "created_at": "2025-09-20T10:00:00Z",
            "updated_at": "2025-09-20T10:00:00Z"
        }
    ],
    "count": 5
}
```

#### 6.2.2 项目管理API

**创建项目**
```
POST /projects
Request Body:
{
    "project_group_id": "uuid",
    "name": "新项目名称",
    "description": "项目描述",
    "goals": "项目目标",
    "owner": "负责人",
    "priority": "medium",
    "start_date": "2025-09-20",
    "estimated_end_date": "2025-12-20"
}

Response:
{
    "data": {
        "id": "uuid",
        "project_group_id": "uuid",
        "name": "新项目名称",
        "status": "planning",
        "progress_percentage": 0,
        "created_at": "2025-09-20T10:00:00Z"
    }
}
```

**获取项目列表**
```
GET /projects?project_group_id=eq.uuid&status=eq.in_progress
Response:
{
    "data": [
        {
            "id": "uuid",
            "name": "项目名称",
            "status": "in_progress",
            "progress_percentage": 45,
            "owner": "负责人",
            "start_date": "2025-09-20",
            "estimated_end_date": "2025-12-20"
        }
    ]
}
```

**更新项目**
```
PATCH /projects?id=eq.uuid
Request Body:
{
    "status": "completed",
    "actual_end_date": "2025-11-15",
    "progress_percentage": 100
}

Response:
{
    "data": {
        "id": "uuid",
        "status": "completed",
        "actual_end_date": "2025-11-15",
        "updated_at": "2025-11-15T10:00:00Z"
    }
}
```

#### 6.2.3 任务管理API

**创建任务**
```
POST /tasks
Request Body:
{
    "project_id": "uuid",
    "name": "任务名称",
    "description": "任务描述",
    "priority": "high",
    "owner": "负责人",
    "estimated_hours": 8,
    "start_date": "2025-09-21",
    "due_date": "2025-09-25"
}
```

**批量更新任务状态**
```
PATCH /tasks?id=in.(uuid1,uuid2,uuid3)
Request Body:
{
    "status": "done"
}
```

**获取任务详情（包含子任务）**
```
GET /tasks?id=eq.uuid&select=*,subtasks(*)
Response:
{
    "data": [
        {
            "id": "uuid",
            "name": "任务名称",
            "status": "in_progress",
            "subtasks": [
                {
                    "id": "uuid",
                    "name": "子任务1",
                    "status": "done"
                }
            ]
        }
    ]
}
```

#### 6.2.4 看板API

**获取看板数据**
```
GET /rpc/get_kanban_data
Request Body:
{
    "project_id": "uuid"
}

Response:
{
    "data": {
        "todo": [
            {
                "id": "uuid",
                "name": "任务1",
                "priority": "high",
                "due_date": "2025-09-25"
            }
        ],
        "in_progress": [],
        "done": [],
        "blocked": []
    }
}
```

**更新任务位置**
```
POST /rpc/update_task_position
Request Body:
{
    "task_id": "uuid",
    "new_status": "in_progress",
    "new_position": 2
}
```

#### 6.2.5 甘特图API

**获取甘特图数据**
```
GET /rpc/get_gantt_data
Request Body:
{
    "project_id": "uuid",
    "start_date": "2025-09-01",
    "end_date": "2025-12-31"
}

Response:
{
    "data": {
        "tasks": [
            {
                "id": "uuid",
                "name": "任务1",
                "start_date": "2025-09-20",
                "end_date": "2025-09-25",
                "progress": 0.6,
                "dependencies": ["uuid2"]
            }
        ]
    }
}
```

#### 6.2.6 统计API

**获取项目统计**
```
GET /rpc/get_project_stats
Request Body:
{
    "project_id": "uuid"
}

Response:
{
    "data": {
        "total_tasks": 15,
        "completed_tasks": 8,
        "completion_rate": 0.53,
        "total_estimated_hours": 120,
        "total_actual_hours": 95,
        "time_efficiency": 1.26
    }
}
```

**获取时间统计**
```
GET /rpc/get_time_stats
Request Body:
{
    "start_date": "2025-09-01",
    "end_date": "2025-09-30",
    "group_by": "project"
}

Response:
{
    "data": [
        {
            "project_id": "uuid",
            "project_name": "项目A",
            "estimated_hours": 40,
            "actual_hours": 35,
            "efficiency": 1.14
        }
    ]
}
```

### 6.3 AI功能API

#### 6.3.1 项目分解API

**智能项目分解**
```
POST /rpc/ai_decompose_project
Request Body:
{
    "project_description": "开发一个用户管理系统，包括用户注册、登录、权限管理等功能",
    "project_goals": "提供完整的用户管理解决方案",
    "estimated_duration": "8周"
}

Response:
{
    "data": {
        "suggested_tasks": [
            {
                "name": "用户注册功能",
                "description": "实现用户注册流程，包括表单验证和邮箱确认",
                "estimated_hours": 16,
                "priority": "high",
                "subtasks": [
                    {
                        "name": "设计注册表单",
                        "estimated_hours": 4
                    },
                    {
                        "name": "实现后端API",
                        "estimated_hours": 8
                    }
                ]
            }
        ]
    }
}
```

#### 6.3.2 智能分析API

**项目风险分析**
```
POST /rpc/ai_analyze_project_risk
Request Body:
{
    "project_id": "uuid"
}

Response:
{
    "data": {
        "risk_level": "medium",
        "risks": [
            {
                "type": "schedule_delay",
                "description": "有3个任务可能延期",
                "impact": "可能影响项目整体进度2周",
                "suggestion": "建议增加人力资源或调整任务优先级"
            }
        ],
        "recommendations": [
            "优先完成阻塞任务",
            "重新评估任务时间估算"
        ]
    }
}
```

### 6.4 数据库函数（RPC）

#### 6.4.1 看板数据函数
```sql
CREATE OR REPLACE FUNCTION get_kanban_data(project_id UUID)
RETURNS JSON AS $$
DECLARE
    result JSON;
BEGIN
    SELECT json_build_object(
        'todo', (SELECT json_agg(row_to_json(t)) FROM (
            SELECT id, name, priority, due_date
            FROM tasks
            WHERE project_id = $1 AND status = 'todo'
            ORDER BY position
        ) t),
        'in_progress', (SELECT json_agg(row_to_json(t)) FROM (
            SELECT id, name, priority, due_date
            FROM tasks
            WHERE project_id = $1 AND status = 'in_progress'
            ORDER BY position
        ) t),
        'done', (SELECT json_agg(row_to_json(t)) FROM (
            SELECT id, name, priority, due_date
            FROM tasks
            WHERE project_id = $1 AND status = 'done'
            ORDER BY position
        ) t),
        'blocked', (SELECT json_agg(row_to_json(t)) FROM (
            SELECT id, name, priority, due_date
            FROM tasks
            WHERE project_id = $1 AND status = 'blocked'
            ORDER BY position
        ) t)
    ) INTO result;

    RETURN result;
END;
$$ LANGUAGE plpgsql;
```

#### 6.4.2 项目统计函数
```sql
CREATE OR REPLACE FUNCTION get_project_stats(project_id UUID)
RETURNS JSON AS $$
DECLARE
    result JSON;
    total_tasks INTEGER;
    completed_tasks INTEGER;
    total_estimated_hours INTEGER;
    total_actual_hours INTEGER;
BEGIN
    SELECT
        COUNT(*),
        COUNT(*) FILTER (WHERE status = 'done'),
        COALESCE(SUM(estimated_hours), 0),
        COALESCE(SUM(actual_hours), 0)
    INTO total_tasks, completed_tasks, total_estimated_hours, total_actual_hours
    FROM tasks
    WHERE project_id = $1;

    SELECT json_build_object(
        'total_tasks', total_tasks,
        'completed_tasks', completed_tasks,
        'completion_rate', CASE WHEN total_tasks > 0 THEN completed_tasks::FLOAT / total_tasks ELSE 0 END,
        'total_estimated_hours', total_estimated_hours,
        'total_actual_hours', total_actual_hours,
        'time_efficiency', CASE WHEN total_actual_hours > 0 THEN total_estimated_hours::FLOAT / total_actual_hours ELSE 0 END
    ) INTO result;

    RETURN result;
END;
$$ LANGUAGE plpgsql;
```

### 6.5 错误处理

#### 6.5.1 错误码定义
- **400**: 请求参数错误
- **401**: 未授权访问
- **403**: 权限不足
- **404**: 资源不存在
- **409**: 数据冲突
- **422**: 数据验证失败
- **500**: 服务器内部错误

#### 6.5.2 错误响应格式
```json
{
    "error": {
        "code": "VALIDATION_ERROR",
        "message": "任务名称不能为空",
        "details": {
            "field": "name",
            "value": "",
            "constraint": "required"
        }
    }
}
```

---

## 7. 项目规划

### 7.1 开发里程碑

#### 7.1.1 项目阶段划分

**阶段1: 基础架构和核心功能 (4周)**
- 周1: 项目初始化、数据库设计、基础UI框架
- 周2: 项目层级结构、基础CRUD操作
- 周3: 看板视图、拖拽功能
- 周4: 基础统计、数据存储优化

**阶段2: 高级视图和时间管理 (3周)**
- 周5: 甘特图视图、时间轴功能
- 周6: 日历视图、时间跟踪
- 周7: 报告统计、数据导出

**阶段3: AI功能集成 (3周)**
- 周8: OpenRouter API集成、基础AI交互
- 周9: 智能项目分解功能
- 周10: 智能分析和自然语言处理

**阶段4: 优化和完善 (2周)**
- 周11: 性能优化、UI/UX改进
- 周12: 测试、文档、部署准备

#### 7.1.2 详细开发计划

**第1周: 项目基础 (40小时)**
- [ ] 项目初始化和开发环境配置 (4小时)
- [ ] Next.js 14 + TypeScript基础架构 (6小时)
- [ ] Supabase数据库设计和配置 (8小时)
- [ ] shadcn/ui组件库集成 (4小时)
- [ ] 基础路由和页面结构 (8小时)
- [ ] 认证和权限系统 (6小时)
- [ ] 基础样式和主题配置 (4小时)

**第2周: 核心数据结构 (40小时)**
- [ ] 项目组管理功能 (6小时)
- [ ] 项目CRUD操作 (10小时)
- [ ] 任务CRUD操作 (10小时)
- [ ] 子任务管理和依赖关系 (8小时)
- [ ] 标签系统实现 (4小时)
- [ ] 数据验证和错误处理 (2小时)

**第3周: 看板视图 (40小时)**
- [ ] 看板布局和UI设计 (8小时)
- [ ] @dnd-kit拖拽功能集成 (12小时)
- [ ] 任务卡片组件 (8小时)
- [ ] 状态变更逻辑 (6小时)
- [ ] 筛选和搜索功能 (4小时)
- [ ] 响应式设计优化 (2小时)

**第4周: 基础统计和优化 (40小时)**
- [ ] 项目进度统计 (8小时)
- [ ] 时间使用统计 (8小时)
- [ ] 仪表盘页面 (10小时)
- [ ] 性能监控和优化 (6小时)
- [ ] 数据备份功能 (6小时)
- [ ] 单元测试编写 (2小时)

**第5周: 甘特图视图 (40小时)**
- [ ] react-gantt-chart集成 (12小时)
- [ ] 甘特图数据处理 (8小时)
- [ ] 拖拽调整时间功能 (10小时)
- [ ] 依赖关系可视化 (6小时)
- [ ] 甘特图工具栏 (4小时)

**第6周: 日历视图和时间跟踪 (40小时)**
- [ ] 日历视图组件 (12小时)
- [ ] 时间跟踪功能 (10小时)
- [ ] 时间记录管理 (8小时)
- [ ] 时间统计分析 (6小时)
- [ ] 时间相关的提醒功能 (4小时)

**第7周: 报告和数据分析 (40小时)**
- [ ] 周报生成功能 (10小时)
- [ ] 月报生成功能 (10小时)
- [ ] 图表组件(Recharts) (10小时)
- [ ] 数据导出功能 (6小时)
- [ ] 报告模板系统 (4小时)

**第8周: AI基础集成 (40小时)**
- [ ] OpenRouter API集成 (8小时)
- [ ] AI助手界面 (10小时)
- [ ] 基础AI对话功能 (10小时)
- [ ] API安全和密钥管理 (6小时)
- [ ] AI响应处理 (6小时)

**第9周: 智能项目分解 (40小时)**
- [ ] 项目描述解析 (10小时)
- [ ] AI分解算法优化 (10小时)
- [ ] 分解结果编辑界面 (10小时)
- [ ] 模板学习和改进 (6小时)
- [ ] 分解历史记录 (4小时)

**第10周: 智能分析功能 (40小时)**
- [ ] 项目风险分析 (12小时)
- [ ] 进度预警系统 (10小时)
- [ ] 自然语言命令处理 (10小时)
- [ ] 智能建议生成 (6小时)
- [ ] AI分析报告 (2小时)

**第11周: 性能优化和UI改进 (40小时)**
- [ ] 前端性能优化 (10小时)
- [ ] 数据库查询优化 (8小时)
- [ ] UI/UX细节改进 (10小时)
- [ ] 响应式设计完善 (6小时)
- [ ] 用户体验测试 (6小时)

**第12周: 测试和部署 (40小时)**
- [ ] 全面功能测试 (15小时)
- [ ] 性能测试 (8小时)
- [ ] 安全测试 (5小时)
- [ ] 文档编写 (8小时)
- [ ] 部署配置 (4小时)

### 7.2 时间估算

#### 7.2.1 功能模块时间分布
- **基础架构**: 16小时 (3.3%)
- **数据层**: 40小时 (8.3%)
- **看板功能**: 40小时 (8.3%)
- **甘特图功能**: 40小时 (8.3%)
- **日历功能**: 28小时 (5.8%)
- **时间跟踪**: 24小时 (5.0%)
- **报告统计**: 40小时 (8.3%)
- **AI功能**: 120小时 (25.0%)
- **UI/UX**: 60小时 (12.5%)
- **测试优化**: 72小时 (15.0%)

#### 7.2.2 关键路径分析
1. **数据库设计** → **基础CRUD** → **看板视图** → **甘特图**
2. **AI集成** → **智能分解** → **智能分析**
3. **时间跟踪** → **统计报告** → **数据分析**

### 7.3 资源需求

- **开发设备**: MacBook Pro 16英寸
- **开发工具**: Claude code（Cli）
- **云服务**: Supabase免费套餐 → 付费套餐
- **AI服务**: OpenRouter API (预估$100/月)


### 7.4 风险评估

#### 7.4.1 技术风险

**高风险**
- **AI API稳定性**: OpenRouter API可能出现服务中断或限制
  - 影响: AI功能无法使用
  - 缓解: 实现API降级机制，准备备用AI服务

**中等风险**
- **甘特图组件复杂性**: react-gantt-chart可能不满足定制需求
  - 影响: 甘特图功能受限
  - 缓解: 评估替代方案，必要时自定义开发

- **拖拽性能**: 大量任务时拖拽可能出现性能问题
  - 影响: 用户体验下降
  - 缓解: 实现虚拟滚动和性能优化

**低风险**
- **浏览器兼容性**: 某些新特性可能在老版本浏览器不支持
  - 影响: 部分功能受限
  - 缓解: 渐进增强设计

#### 7.4.2 进度风险

**高风险**
- **AI功能开发复杂性**: AI功能开发可能超出预期时间
  - 影响: 项目延期2-3周
  - 缓解: AI功能分阶段实现，核心功能优先

**中等风险**
- **UI组件定制**: shadcn/ui定制可能需要额外时间
  - 影响: 项目延期1周
  - 缓解: 简化UI设计，使用标准组件

#### 7.4.3 业务风险

**低风险**
- **需求变更**: 用户需求可能在开发过程中发生变化
  - 影响: 重新开发部分功能
  - 缓解: 迭代开发，及时沟通确认需求

#### 7.4.4 风险应对策略

**风险监控**
- 每周进行风险评估
- 建立风险预警机制
- 定期评估API服务状态

**应急计划**
- AI功能降级方案
- 性能问题快速修复流程
- 备用技术方案准备

---

## 8. 成功指标

### 8.1 关键绩效指标（KPI）

#### 8.1.1 功能完整性指标
- **功能覆盖率**: ≥95% 的需求功能实现
- **核心功能稳定性**: P0功能零致命缺陷
- **API响应成功率**: ≥99.5%
- **数据一致性**: 100% 数据完整性保证

#### 8.1.2 性能指标
- **页面加载时间**: 首屏 < 2秒
- **API响应时间**: 平均 < 500ms
- **AI功能响应**: < 10秒
- **系统可用性**: ≥99% 正常运行时间

#### 8.1.3 用户体验指标
- **界面响应度**: 操作响应 < 100ms
- **错误率**: 用户操作错误率 < 5%
- **学习成本**: 新功能上手时间 < 30分钟
- **操作效率**: 相比传统方式提升 ≥30%

### 8.2 用户采纳指标

#### 8.2.1 使用频率指标
- **日活跃度**: 每日使用时间 ≥2小时
- **功能使用率**: 核心功能使用率 ≥80%
- **AI功能采纳**: AI功能使用率 ≥60%
- **数据输入量**: 每周新增任务 ≥20个

#### 8.2.2 效率提升指标
- **项目管理效率**: 项目规划时间减少 ≥50%
- **任务完成率**: 按时完成率 ≥85%
- **时间估算准确性**: 误差 ≤20%
- **决策支持**: AI建议采纳率 ≥70%

### 8.3 业务目标

#### 8.3.1 短期目标 (3个月)
- 成功管理20+个活跃项目
- 累计创建300+个任务
- AI功能每周使用 ≥10次
- 生成50+份自动化报告

#### 8.3.2 中期目标 (6个月)
- 项目完成率提升30%
- 时间估算准确性达到80%
- AI建议采纳率达到70%
- 系统稳定性达到99%+

#### 8.3.3 长期目标 (1年)
- 成为个人项目管理的主要工具
- 累计管理100+个项目
- AI功能成为日常工作流程的一部分
- 建立完整的项目管理数据模型

### 8.4 测量方法

#### 8.4.1 数据收集方法

**系统性能监控**
- 前端性能监控: Web Vitals指标收集
- API监控: 响应时间和成功率统计
- 数据库监控: 查询性能和资源使用情况
- AI服务监控: API调用成功率和响应时间

**用户行为分析**
- 操作日志记录: 记录用户操作路径和频率
- 功能使用统计: 各功能模块使用次数和时长
- 错误日志分析: 用户遇到的错误和问题
- 时间跟踪分析: 实际使用时间vs预期时间

#### 8.4.2 数据分析维度

**时间维度**
- 日度分析: 每日使用情况和性能表现
- 周度分析: 周使用模式和趋势变化
- 月度分析: 月度目标完成情况
- 季度分析: 长期趋势和改进效果

**功能维度**
- 核心功能: 项目管理、任务管理基础功能
- 高级功能: 甘特图、看板视图使用情况
- AI功能: 智能分解、分析功能效果
- 辅助功能: 报告、统计功能使用情况

#### 8.4.3 评估报告

**周度评估报告**
- 系统性能状况
- 功能使用统计
- 发现的问题和改进点
- 下周改进计划

**月度评估报告**
- KPI达成情况
- 用户满意度评估
- 业务目标进展
- 技术债务和优化建议

**季度评估报告**
- 整体目标完成情况
- 产品发展方向建议
- 技术架构优化建议
- 下季度规划调整

### 8.5 成功标准定义

#### 8.5.1 MVP成功标准
- [ ] 完成所有P0功能开发
- [ ] 核心功能稳定运行30天
- [ ] 性能指标达到基准要求
- [ ] 用户能够独立完成项目管理全流程

#### 8.5.2 功能成功标准
- [ ] 看板视图拖拽功能流畅使用
- [ ] 甘特图准确显示项目时间线
- [ ] AI项目分解准确率 ≥80%
- [ ] 报告生成功能正常工作

#### 8.5.3 产品成功标准
- [ ] 日常项目管理完全迁移到系统
- [ ] 项目管理效率显著提升
- [ ] AI功能成为工作流程一部分
- [ ] 系统稳定性满足生产使用要求

---

## 9. 附录

### 9.1 术语表

| 术语 | 定义 |
|------|------|
| PRD | Product Requirements Document，产品需求文档 |
| MVP | Minimum Viable Product，最小可行产品 |
| CRUD | Create, Read, Update, Delete，基础数据操作 |
| RLS | Row Level Security，行级安全策略 |
| JWT | JSON Web Token，身份验证令牌 |
| API | Application Programming Interface，应用程序接口 |
| UI/UX | User Interface/User Experience，用户界面/用户体验 |
| KPI | Key Performance Indicator，关键绩效指标 |
| P0/P1/P2 | 功能优先级等级 (P0最高优先级) |

### 9.2 参考资料

#### 9.2.1 技术文档
- [Next.js 14 Documentation](https://nextjs.org/docs)
- [Supabase Documentation](https://supabase.com/docs)
- [shadcn/ui Components](https://ui.shadcn.com/)
- [Zustand State Management](https://github.com/pmndrs/zustand)
- [@dnd-kit Documentation](https://dndkit.com/)
- [OpenRouter API Documentation](https://openrouter.ai/docs)

#### 9.2.2 设计参考
- [Tailwind CSS](https://tailwindcss.com/)
- [Radix UI Primitives](https://www.radix-ui.com/)
- [Lucide Icons](https://lucide.dev/)

#### 9.2.3 项目管理参考
- [敏捷开发实践](https://agilemanifesto.org/)
- [Scrum方法论](https://www.scrum.org/)
- [看板方法](https://kanbanize.com/kanban-resources/getting-started/what-is-kanban)

### 9.3 更新记录

| 版本 | 日期 | 更新内容 | 更新人 |
|------|------|----------|--------|
| 1.0 | 2025-09-20 | 初始版本创建 | 产品经理 |


---

**文档状态**: 草稿版本
**下次更新**: 根据开发进展和反馈进行更新
**维护人**: 产品经理