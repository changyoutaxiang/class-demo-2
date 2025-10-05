# 工作台与洞察页面重构指南

> **版本**: v1.0
> **创建日期**: 2025-10-05
> **状态**: 设计阶段
> **预计开发周期**: 6天

---

## 📋 目录

- [项目概述](#项目概述)
- [产品设计理念](#产品设计理念)
- [工作台页面设计](#工作台页面设计)
- [洞察页面设计](#洞察页面设计)
- [技术架构设计](#技术架构设计)
- [视觉设计系统](#视觉设计系统)
- [实施计划](#实施计划)
- [风险与挑战](#风险与挑战)
- [创新点总结](#创新点总结)
- [附录](#附录)

---

## 项目概述

### 🎯 重构目标

将现有的单一仪表盘页面拆分为两个职责明确的页面：

1. **工作台 (Workspace)** - 行动中心
   - 快速决策和即时行动
   - 高频访问（每天多次）
   - 专注于"今天要做什么"

2. **洞察 (Insights)** - 决策中心
   - 全局视角和数据分析
   - 周期性回顾（每周1-2次）
   - 专注于"整体进展如何"

### 📊 重构策略

采用**渐进式重构**策略，确保零风险切换：

```mermaid
graph LR
    A[现有仪表盘] -->|保留运行| B[新工作台页面]
    A -->|保留运行| C[新洞察页面]
    B -->|测试验证| D[替换仪表盘]
    C -->|测试验证| D
    D -->|清理| E[删除旧代码]
```

**优势**：
- ✅ 零风险 - 旧页面保持运行
- ✅ 快速回滚 - 出问题立即切回
- ✅ 用户体验连续 - 不影响现有使用

---

## 产品设计理念

### 核心定位差异化

#### 工作台 (Workspace)

**用户意图**: 我今天要做什么？

| 维度 | 特征 |
|------|------|
| **设计目标** | 快速决策 + 即时行动 |
| **交互频率** | 每天多次访问 |
| **信息密度** | 中等（聚焦当前） |
| **操作复杂度** | 简单快速 |
| **视觉风格** | 明快、行动导向 |

**用户场景**：
```
场景1: 早上打开电脑
→ 查看重点项目状态
→ 浏览今日/明日任务
→ 快速调整任务优先级
→ 开始执行

场景2: 任务间隙
→ 快速标记任务完成
→ 添加新任务到矩阵
→ 查看重点文档
```

#### 洞察 (Insights)

**用户意图**: 整体进展如何？趋势是什么？

| 维度 | 特征 |
|------|------|
| **设计目标** | 全局视角 + 数据分析 |
| **交互频率** | 每周1-2次回顾 |
| **信息密度** | 高（全局数据） |
| **操作复杂度** | 分析型 |
| **视觉风格** | 专业、数据驱动 |

**用户场景**：
```
场景1: 周五复盘
→ 查看项目健康状态
→ 分析本周完成情况
→ 识别风险和阻塞
→ 规划下周重点

场景2: 月度总结
→ 查看趋势图表
→ 对比不同项目组
→ 生成报告数据
```

### 用户价值主张

```
传统仪表盘的问题：
❌ 信息过载 - 太多内容混在一起
❌ 职责不清 - 不知道该看什么
❌ 效率低下 - 找不到今天要做的事

重构后的价值：
✅ 明确场景 - 工作台=执行，洞察=分析
✅ 快速决策 - 任务矩阵可视化优先级
✅ 专注当下 - 工作台聚焦本周任务
✅ 数据驱动 - 洞察提供决策依据
```

---

## 工作台页面设计

> **路由**: `/workspace`
> **访问频率**: 每天3-5次
> **核心价值**: 让用户快速知道"现在该做什么"

### 整体布局

```
┌─────────────────────────────────────────────┐
│  🏠 工作台                    [刷新] [设置] │
├─────────────────────────────────────────────┤
│                                              │
│  ⚡ 重点项目 (5/6)          [+ 添加重点项目] │
│  ┌──────┐ ┌──────┐ ┌──────┐                │
│  │项目A │ │项目B │ │项目C │                │
│  │65%   │ │45%   │ │30%   │                │
│  └──────┘ └──────┘ └──────┘                │
│                                              │
│  📊 本周任务矩阵 (15项)    [本周: 12.23-29] │
│  ┌──────────────┬──────────────┐            │
│  │ 🔴 重要且紧急│ 🟡 重要不紧急│            │
│  │   Do First  │   Schedule   │            │
│  ├──────────────┼──────────────┤            │
│  │ 🔵 不重要紧急│ ⚪ 不重要不紧│            │
│  │   Delegate  │   Eliminate  │            │
│  └──────────────┴──────────────┘            │
│                                              │
│  📄 重点文档 (4/6)          [+ 添加重点文档] │
│  ┌──────┐ ┌──────┐ ┌──────┐                │
│  │ PRD  │ │周报  │ │API文档│               │
│  └──────┘ └──────┘ └──────┘                │
│                                              │
└─────────────────────────────────────────────┘
```

---

### 模块1: 重点项目

#### 设计说明

**保留现有设计**，增加健康状态灯和快速操作。

#### 功能增强

```typescript
interface FeaturedProjectEnhanced extends FeaturedProject {
  // 新增字段
  healthStatus: 'healthy' | 'warning' | 'danger';
  todayProgress: {
    completedTasks: number;
    message: string;  // "+2任务完成"
  };
  quickActions: {
    viewKanban: () => void;
    addTask: () => void;
  };
}
```

#### 健康状态判断逻辑

```typescript
function calculateHealthStatus(project: Project): HealthStatus {
  const { progress, overdueRatio, blockedRatio } = project;

  // 计算健康分数 (0-100)
  const healthScore = (
    progress * 0.4 +                        // 进度权重40%
    (1 - overdueRatio) * 100 * 0.3 +        // 超期权重30%
    (1 - blockedRatio) * 100 * 0.3          // 阻塞权重30%
  );

  if (healthScore >= 75) return 'healthy';   // 🟢 健康
  if (healthScore >= 50) return 'warning';   // 🟡 警告
  return 'danger';                           // 🔴 危险
}
```

#### UI示例

```tsx
<div className="featured-project-card">
  <div className="header">
    {/* 健康状态灯 */}
    <HealthStatusIndicator status={project.healthStatus} />
    <h3>{project.name}</h3>
    <PriorityBadge priority={project.priority} />
  </div>

  {/* 进度条 */}
  <ProgressBar value={project.progress} />

  {/* 今日进展 */}
  {project.todayProgress && (
    <Badge variant="success">
      {project.todayProgress.message}
    </Badge>
  )}

  {/* 快速操作 */}
  <div className="quick-actions">
    <Button size="sm" onClick={viewKanban}>
      看板
    </Button>
    <Button size="sm" variant="ghost" onClick={addTask}>
      + 任务
    </Button>
  </div>
</div>
```

---

### 模块2: 本周任务矩阵 ⭐ 核心创新

#### 设计理念

采用**艾森豪威尔矩阵 (Eisenhower Matrix)** 可视化任务优先级，让用户通过拖拽即可完成决策。

#### 矩阵四象限

```
┌───────────────────────────┬───────────────────────────┐
│ 🔴 重要且紧急            │ 🟡 重要不紧急            │
│ Do First (立即执行)      │ Schedule (计划安排)      │
│                           │                           │
│ • 今天/明天截止           │ • 长期重要目标            │
│ • 高优先级                │ • 战略性任务              │
│ • 紧急情况                │ • 能力建设                │
│                           │                           │
│ [拖拽任务到此] 🎯        │ [拖拽任务到此] 📅        │
├───────────────────────────┼───────────────────────────┤
│ 🔵 不重要但紧急          │ ⚪ 不重要不紧急          │
│ Delegate (快速处理)      │ Eliminate (考虑删除)     │
│                           │                           │
│ • 干扰性任务              │ • 时间浪费者              │
│ • 别人的紧急              │ • 可以放弃                │
│ • 应该委托                │ • 低价值活动              │
│                           │                           │
│ [拖拽任务到此] ⚡        │ [拖拽任务到此] 🗑️       │
└───────────────────────────┴───────────────────────────┘
```

#### 象限判断算法

```typescript
/**
 * 判断任务所属象限
 */
function categorizeTaskToQuadrant(task: Task): Quadrant {
  const now = new Date();
  const dueDate = parseISO(task.due_date!);
  const daysUntilDue = differenceInDays(dueDate, now);

  // 紧急性判断：今天或明天截止 = 紧急
  const isUrgent = daysUntilDue <= 2;

  // 重要性判断：优先级为 urgent 或 high = 重要
  const isImportant = ['urgent', 'high'].includes(task.priority);

  // 象限分配
  if (isImportant && isUrgent) return 'do-first';      // 红色象限
  if (isImportant && !isUrgent) return 'schedule';     // 黄色象限
  if (!isImportant && isUrgent) return 'delegate';     // 蓝色象限
  return 'eliminate';                                   // 灰色象限
}
```

#### 拖拽交互流程

```mermaid
sequenceDiagram
    participant U as 用户
    participant UI as 前端UI
    participant SA as Server Action
    participant DB as 数据库

    U->>UI: 拖起任务卡片
    UI->>UI: 显示拖拽效果（放大、半透明）

    U->>UI: 移动到新象限
    UI->>UI: 目标象限高亮（脉冲动画）

    U->>UI: 放下任务
    UI->>UI: 乐观更新（立即显示在新象限）
    UI->>UI: 显示Toast提示

    UI->>SA: updateTaskQuadrant(taskId, newQuadrant)
    SA->>DB: UPDATE tasks SET priority=?, manual_urgency=?
    DB-->>SA: 更新成功
    SA-->>UI: revalidatePath('/workspace')

    alt 更新失败
        SA-->>UI: 返回错误
        UI->>UI: 回滚UI状态
        UI->>U: 显示错误Toast
    end
```

#### 任务卡片设计

```tsx
interface TaskCardInMatrix {
  id: string;
  name: string;
  project: {
    name: string;
    color: string;
  };
  priority: 'urgent' | 'high' | 'medium' | 'low';
  dueDate: Date;
  estimatedHours: number;
  tags: string[];
}
```

**UI结构**：

```tsx
<div className="matrix-task-card" draggable>
  <div className="card-header">
    <Badge priority={task.priority} />
    <DueDateBadge dueDate={task.dueDate} />
  </div>

  <h4 className="task-name">{task.name}</h4>

  <div className="card-meta">
    <span className="project">
      <ProjectColorDot color={task.project.color} />
      {task.project.name}
    </span>
    <span className="estimate">
      ⏱️ {task.estimatedHours}h
    </span>
  </div>

  {task.tags.length > 0 && (
    <div className="tags">
      {task.tags.map(tag => (
        <Tag key={tag}>{tag}</Tag>
      ))}
    </div>
  )}

  {/* 拖拽手柄 */}
  <DragHandle />
</div>
```

#### 空状态引导

```typescript
const EMPTY_STATE_CONFIG = {
  'do-first': {
    icon: '🎉',
    message: '太棒了！没有火烧眉毛的事情',
    hint: '这是理想状态，保持！',
    color: 'text-green-500'
  },
  'schedule': {
    icon: '💡',
    message: '这里应该放长期重要目标',
    hint: '投入时间在这里创造最大价值',
    color: 'text-blue-500'
  },
  'delegate': {
    icon: '✨',
    message: '保持这个象限简洁',
    hint: '尽快完成或委托他人',
    color: 'text-yellow-500'
  },
  'eliminate': {
    icon: '🗑️',
    message: '很好，没有时间浪费者',
    hint: '继续保持专注！',
    color: 'text-gray-500'
  }
};
```

#### 智能提示系统

```typescript
interface SmartSuggestion {
  type: 'warning' | 'recommendation' | 'insight';
  message: string;
  action?: {
    label: string;
    onClick: () => void;
  };
}

function generateSmartSuggestions(
  tasks: Record<Quadrant, Task[]>
): SmartSuggestion[] {
  const suggestions: SmartSuggestion[] = [];

  // 红色象限过载警告
  if (tasks['do-first'].length > 5) {
    suggestions.push({
      type: 'warning',
      message: `你有 ${tasks['do-first'].length} 个紧急任务，考虑重新评估优先级`,
      action: {
        label: '查看建议',
        onClick: () => showPriorityReviewDialog()
      }
    });
  }

  // 任务停留时间过长
  const staleTasks = tasks['delegate'].filter(task => {
    const createdDays = differenceInDays(new Date(), parseISO(task.created_at));
    return createdDays > 3;
  });

  if (staleTasks.length > 0) {
    suggestions.push({
      type: 'recommendation',
      message: `${staleTasks.length} 个任务在"快速处理"停留超过3天，考虑移至"重要且紧急"`,
      action: {
        label: '批量移动',
        onClick: () => batchMoveTasksToQuadrant(staleTasks, 'do-first')
      }
    });
  }

  // 低价值任务建议删除
  const eliminateTasks = tasks['eliminate'].filter(task => {
    const createdDays = differenceInDays(new Date(), parseISO(task.created_at));
    return createdDays > 14;
  });

  if (eliminateTasks.length > 0) {
    suggestions.push({
      type: 'insight',
      message: `${eliminateTasks.length} 个任务在"考虑删除"停留超过2周，建议彻底删除`,
      action: {
        label: '批量删除',
        onClick: () => batchDeleteTasks(eliminateTasks)
      }
    });
  }

  return suggestions;
}
```

---

### 模块3: 重点文档

#### 设计优化

相比现有实现，增加**快速预览**功能。

#### 快速预览实现

```tsx
<DocumentCard
  document={doc}
  onQuickPreview={() => {
    // 使用Dialog显示文档预览
    openPreviewDialog({
      title: doc.title,
      content: doc.content,
      metadata: {
        project: doc.project?.name,
        lastUpdated: doc.updated_at,
        author: doc.created_by
      }
    });
  }}
/>
```

#### 文档分组显示

```tsx
const groupedDocs = groupBy(featuredDocs, 'type');

<div className="document-groups">
  {Object.entries(groupedDocs).map(([type, docs]) => (
    <div key={type} className="document-group">
      <h4 className="group-title">
        {getDocumentTypeLabel(type)}
        <Badge variant="secondary">{docs.length}</Badge>
      </h4>

      <div className="document-grid">
        {docs.map(doc => (
          <DocumentCard key={doc.id} document={doc} />
        ))}
      </div>
    </div>
  ))}
</div>
```

---

## 洞察页面设计

> **路由**: `/insights`
> **访问频率**: 每周1-2次
> **核心价值**: 全局视角，数据驱动决策

### 整体布局

```
┌─────────────────────────────────────────────┐
│  📊 洞察                      [导出] [筛选] │
├─────────────────────────────────────────────┤
│                                              │
│  📊 项目健康看板             [查看全部 →]  │
│  ┌─────────────────────────────────────┐   │
│  │ AI训战营 (5个项目)     健康度: 75分 │   │
│  │ ▓▓▓▓▓▓▓▓░░ 85%  🟢 项目A           │   │
│  │ ▓▓▓▓▓▓░░░░ 60%  🟡 项目B  ⚠️ 2超期│   │
│  └─────────────────────────────────────┘   │
│                                              │
│  📈 近期动态                   [过去7天]    │
│  ┌─────────────────────────────────────┐   │
│  │ 今天 12月25日                        │   │
│  │ 15:30 ✅ 完成任务"API设计"          │   │
│  │ 14:20 📝 创建任务"代码审查"         │   │
│  └─────────────────────────────────────┘   │
│                                              │
│  📉 任务完成趋势               [最近30天]   │
│  ┌─────────────────────────────────────┐   │
│  │      ┌─┐                             │   │
│  │  ┌─┐│ │  ┌─┐                        │   │
│  │┌─┤ ││ │┌─┤ │                        │   │
│  └─────────────────────────────────────┘   │
│                                              │
└─────────────────────────────────────────────┘
```

---

### 模块1: 项目健康看板

#### 健康度计算公式

```typescript
interface ProjectHealth {
  score: number;        // 0-100分
  status: 'healthy' | 'warning' | 'danger';
  factors: {
    progress: number;       // 进度分 (0-40)
    overdueRatio: number;   // 超期比例 (0-30)
    blockedRatio: number;   // 阻塞比例 (0-30)
  };
  trend: 'up' | 'down' | 'stable';  // 趋势
}

function calculateProjectHealth(project: Project): ProjectHealth {
  const progressScore = project.progress * 0.4;
  const overdueScore = (1 - project.overdueRatio) * 30;
  const blockedScore = (1 - project.blockedRatio) * 30;

  const totalScore = progressScore + overdueScore + blockedScore;

  let status: HealthStatus;
  if (totalScore >= 75) status = 'healthy';
  else if (totalScore >= 50) status = 'warning';
  else status = 'danger';

  // 计算趋势（对比上周）
  const lastWeekScore = getLastWeekHealthScore(project.id);
  const trend =
    totalScore > lastWeekScore + 5 ? 'up' :
    totalScore < lastWeekScore - 5 ? 'down' :
    'stable';

  return {
    score: Math.round(totalScore),
    status,
    factors: {
      progress: progressScore,
      overdueRatio: project.overdueRatio,
      blockedRatio: project.blockedRatio
    },
    trend
  };
}
```

#### 项目组聚合展示

```tsx
interface ProjectGroupHealth {
  groupId: string;
  groupName: string;
  projectCount: number;
  avgHealth: number;
  healthDistribution: {
    healthy: number;
    warning: number;
    danger: number;
  };
  projects: ProjectHealth[];
}

<div className="project-group-health">
  <div className="group-header">
    <h3>{group.groupName}</h3>
    <Badge>
      {group.projectCount} 个项目
    </Badge>
    <HealthScore value={group.avgHealth} />
  </div>

  <div className="health-overview">
    <HealthBar distribution={group.healthDistribution} />
  </div>

  <Collapsible>
    <CollapsibleTrigger>
      查看详情
    </CollapsibleTrigger>
    <CollapsibleContent>
      {group.projects.map(project => (
        <ProjectHealthRow key={project.id} project={project} />
      ))}
    </CollapsibleContent>
  </Collapsible>
</div>
```

#### 异常项目高亮

```typescript
function getHighlightedProjects(groups: ProjectGroupHealth[]) {
  const allProjects = groups.flatMap(g => g.projects);

  return {
    needAttention: allProjects
      .filter(p => p.status === 'warning')
      .sort((a, b) => a.score - b.score)
      .slice(0, 3),

    critical: allProjects
      .filter(p => p.status === 'danger'),

    improving: allProjects
      .filter(p => p.trend === 'up')
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
  };
}
```

---

### 模块2: 活动时间线

#### 活动类型定义

```typescript
type ActivityType =
  | 'task_completed'      // ✅ 完成任务
  | 'task_created'        // 📝 创建任务
  | 'project_started'     // 🚀 启动项目
  | 'project_completed'   // 🎉 完成项目
  | 'milestone_reached'   // 🎯 达成里程碑
  | 'document_created'    // 📄 创建文档
  | 'weekly_report'       // 📊 生成周报
  | 'priority_changed';   // ⚡ 优先级调整

interface Activity {
  id: string;
  type: ActivityType;
  timestamp: Date;
  actor: {
    id: string;
    name: string;
  };
  subject: {
    type: 'task' | 'project' | 'document';
    id: string;
    name: string;
  };
  metadata?: Record<string, any>;
}
```

#### 时间线UI实现

```tsx
<div className="activity-timeline">
  {groupByDate(activities).map(({ date, activities }) => (
    <div key={date} className="timeline-date-group">
      <div className="timeline-date-header">
        <span className="date">{formatDate(date)}</span>
        <Badge variant="secondary">
          {activities.length} 项活动
        </Badge>
      </div>

      <div className="timeline-items">
        {activities.map(activity => (
          <ActivityItem key={activity.id} activity={activity} />
        ))}
      </div>
    </div>
  ))}
</div>
```

#### 活动统计

```typescript
function calculateActivityStats(
  activities: Activity[],
  period: 'week' | 'month'
) {
  const startDate =
    period === 'week' ? startOfWeek(new Date()) : startOfMonth(new Date());

  const periodActivities = activities.filter(a =>
    isAfter(a.timestamp, startDate)
  );

  return {
    totalActivities: periodActivities.length,
    byType: groupBy(periodActivities, 'type'),
    completedTasks: periodActivities.filter(
      a => a.type === 'task_completed'
    ).length,
    avgTasksPerDay: periodActivities.filter(
      a => a.type === 'task_completed'
    ).length / differenceInDays(new Date(), startDate),
    comparison: {
      vsLastPeriod: calculateGrowthRate(activities, period)
    }
  };
}
```

---

### 模块3: 趋势分析

#### 任务完成趋势图

使用 **Recharts** 实现。

```tsx
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';

interface TaskCompletionTrend {
  date: string;
  completed: number;
  created: number;
  avgCompletionTime: number; // 小时
}

<LineChart data={trendData} width={800} height={300}>
  <CartesianGrid strokeDasharray="3 3" />
  <XAxis dataKey="date" />
  <YAxis />
  <Tooltip />
  <Line
    type="monotone"
    dataKey="completed"
    stroke="#10b981"
    name="完成任务"
  />
  <Line
    type="monotone"
    dataKey="created"
    stroke="#3b82f6"
    name="新增任务"
  />
</LineChart>
```

#### 关键指标计算

```typescript
interface TrendMetrics {
  avgDailyCompletion: number;      // 平均每日完成
  completionRate: number;          // 完成率
  completionRateTrend: number;     // 完成率趋势 (+15%)
  peakProductivityDay: string;     // 最高产出日 (周三)
  avgCompletionTime: number;       // 平均完成时间 (天)
}

function calculateTrendMetrics(
  activities: Activity[],
  period: number // 天数
): TrendMetrics {
  const endDate = new Date();
  const startDate = subDays(endDate, period);

  const completedTasks = activities.filter(
    a => a.type === 'task_completed' &&
         isWithinInterval(a.timestamp, { start: startDate, end: endDate })
  );

  // 平均每日完成
  const avgDailyCompletion = completedTasks.length / period;

  // 完成率（完成/创建）
  const createdTasks = activities.filter(
    a => a.type === 'task_created' &&
         isWithinInterval(a.timestamp, { start: startDate, end: endDate })
  );
  const completionRate =
    createdTasks.length > 0 ? completedTasks.length / createdTasks.length : 0;

  // 对比上期计算趋势
  const prevPeriodEnd = startDate;
  const prevPeriodStart = subDays(prevPeriodEnd, period);
  const prevCompletionRate = calculateCompletionRate(
    activities,
    prevPeriodStart,
    prevPeriodEnd
  );
  const completionRateTrend =
    ((completionRate - prevCompletionRate) / prevCompletionRate) * 100;

  // 找出最高产出日
  const byDayOfWeek = groupBy(completedTasks, a =>
    format(a.timestamp, 'EEEE', { locale: zhCN })
  );
  const peakProductivityDay = Object.entries(byDayOfWeek)
    .sort(([,a], [,b]) => b.length - a.length)[0][0];

  // 平均完成时间
  const completionTimes = completedTasks
    .map(a => {
      const task = findTaskById(a.subject.id);
      return task ? differenceInDays(a.timestamp, task.created_at) : 0;
    })
    .filter(t => t > 0);
  const avgCompletionTime =
    completionTimes.reduce((sum, t) => sum + t, 0) / completionTimes.length;

  return {
    avgDailyCompletion: Math.round(avgDailyCompletion * 10) / 10,
    completionRate: Math.round(completionRate * 100),
    completionRateTrend: Math.round(completionRateTrend),
    peakProductivityDay,
    avgCompletionTime: Math.round(avgCompletionTime * 10) / 10
  };
}
```

---

## 技术架构设计

### 文件结构

```
project-manager/
├── app/
│   ├── workspace/                      # 🆕 工作台页面
│   │   ├── page.tsx                   # 服务器组件入口
│   │   ├── layout.tsx                 # 工作台专属布局
│   │   ├── loading.tsx                # 加载骨架屏
│   │   ├── error.tsx                  # 错误边界
│   │   ├── actions.ts                 # Server Actions
│   │   └── components/
│   │       ├── featured-projects/     # 重点项目模块
│   │       │   ├── index.tsx
│   │       │   ├── project-card.tsx
│   │       │   └── use-featured-projects.ts
│   │       ├── task-matrix/           # 任务矩阵模块 ⭐
│   │       │   ├── index.tsx          # 主组件（客户端）
│   │       │   ├── matrix-quadrant.tsx
│   │       │   ├── matrix-task-card.tsx
│   │       │   ├── quadrant-config.ts
│   │       │   ├── use-task-matrix.ts
│   │       │   └── types.ts
│   │       └── featured-documents/    # 重点文档模块
│   │           ├── index.tsx
│   │           ├── document-card.tsx
│   │           └── document-preview-dialog.tsx
│   │
│   ├── insights/                       # 🆕 洞察页面
│   │   ├── page.tsx
│   │   ├── layout.tsx
│   │   ├── loading.tsx
│   │   ├── actions.ts
│   │   └── components/
│   │       ├── project-health-board/
│   │       │   ├── index.tsx
│   │       │   ├── project-group-card.tsx
│   │       │   └── health-calculator.ts
│   │       ├── activity-timeline/
│   │       │   ├── index.tsx
│   │       │   ├── activity-item.tsx
│   │       │   └── activity-stats.tsx
│   │       └── trend-charts/
│   │           ├── index.tsx
│   │           ├── task-completion-chart.tsx
│   │           └── metrics-calculator.ts
│   │
│   └── (dashboard)/                    # 保留旧仪表盘
│       └── page-legacy.tsx
│
├── lib/
│   ├── data/
│   │   ├── workspace.ts               # 工作台数据获取
│   │   ├── insights.ts                # 洞察数据获取
│   │   └── health-calculator.ts       # 健康度计算逻辑
│   │
│   └── services/
│       ├── task-matrix.ts             # 任务矩阵业务逻辑
│       └── activity-tracker.ts        # 活动追踪
│
├── types/
│   ├── workspace.ts                   # 工作台类型定义
│   └── insights.ts                    # 洞察类型定义
│
└── components/
    └── shared/                         # 共享组件
        ├── health-indicator.tsx
        ├── trend-badge.tsx
        └── activity-icon.tsx
```

---

### 核心实现方案

#### 1. 工作台页面 - 服务器组件

```typescript
// app/workspace/page.tsx
import { Suspense } from 'react';
import {
  getFeaturedProjects,
  getWeekTasksForMatrix,
  getFeaturedDocuments
} from '@/lib/data/workspace';
import { FeaturedProjects } from './components/featured-projects';
import { TaskMatrix } from './components/task-matrix';
import { FeaturedDocuments } from './components/featured-documents';

export const metadata = {
  title: '工作台 - 项目管理系统',
  description: '快速查看重点项目、本周任务和重点文档'
};

// 服务器组件，直接查询数据库
export default async function WorkspacePage() {
  // 并行获取数据
  const [featuredProjects, matrixTasks, featuredDocs] = await Promise.all([
    getFeaturedProjects(),
    getWeekTasksForMatrix(),
    getFeaturedDocuments()
  ]);

  return (
    <div className="workspace-container space-y-6 p-6">
      <header className="workspace-header">
        <h1 className="text-3xl font-bold text-white">工作台</h1>
        <p className="text-gray-400 mt-1">
          {format(new Date(), 'yyyy年MM月dd日 EEEE', { locale: zhCN })}
        </p>
      </header>

      {/* 重点项目 */}
      <Suspense fallback={<FeaturedProjectsSkeleton />}>
        <FeaturedProjects initialData={featuredProjects} />
      </Suspense>

      {/* 任务矩阵（核心） */}
      <Suspense fallback={<TaskMatrixSkeleton />}>
        <TaskMatrix initialTasks={matrixTasks} />
      </Suspense>

      {/* 重点文档 */}
      <Suspense fallback={<FeaturedDocumentsSkeleton />}>
        <FeaturedDocuments initialData={featuredDocs} />
      </Suspense>
    </div>
  );
}
```

#### 2. 数据获取函数

```typescript
// lib/data/workspace.ts
import { supabase } from '@/lib/supabase/client';
import { startOfWeek, endOfWeek } from 'date-fns';

/**
 * 获取本周任务并分配到矩阵象限
 */
export async function getWeekTasksForMatrix() {
  const startDate = startOfWeek(new Date(), { weekStartsOn: 1 });
  const endDate = endOfWeek(new Date(), { weekStartsOn: 1 });

  // 查询本周任务
  const { data: tasks, error } = await supabase
    .from('tasks')
    .select(`
      *,
      project:projects(
        id,
        name,
        project_group:project_groups(name)
      )
    `)
    .gte('due_date', startDate.toISOString())
    .lte('due_date', endDate.toISOString())
    .in('status', ['todo', 'in_progress', 'blocked'])
    .order('due_date', { ascending: true });

  if (error) {
    console.error('Error fetching week tasks:', error);
    return {
      'do-first': [],
      'schedule': [],
      'delegate': [],
      'eliminate': []
    };
  }

  // 在服务器端分配象限
  return categorizeTasksByQuadrant(tasks || []);
}

/**
 * 根据紧急性和重要性分配任务到象限
 */
function categorizeTasksByQuadrant(tasks: Task[]) {
  const now = new Date();

  return tasks.reduce((acc, task) => {
    // 如果用户手动设置了紧急性，优先使用
    let isUrgent: boolean;
    if (task.manual_urgency !== null) {
      isUrgent = task.manual_urgency;
    } else {
      // 自动判断：距离截止日期 ≤ 2天 = 紧急
      const daysUntilDue = differenceInDays(
        parseISO(task.due_date!),
        now
      );
      isUrgent = daysUntilDue <= 2;
    }

    // 重要性判断
    const isImportant = ['urgent', 'high'].includes(task.priority);

    // 分配象限
    const quadrant =
      isImportant && isUrgent ? 'do-first' :
      isImportant && !isUrgent ? 'schedule' :
      !isImportant && isUrgent ? 'delegate' :
      'eliminate';

    acc[quadrant].push({ ...task, quadrant });
    return acc;
  }, {
    'do-first': [],
    'schedule': [],
    'delegate': [],
    'eliminate': []
  } as Record<Quadrant, TaskWithQuadrant[]>);
}
```

#### 3. 任务矩阵组件 - 客户端拖拽

```typescript
// app/workspace/components/task-matrix/index.tsx
'use client';

import { useState } from 'react';
import {
  DndContext,
  DragOverlay,
  closestCorners,
  PointerSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent
} from '@dnd-kit/core';
import { MatrixQuadrant } from './matrix-quadrant';
import { MatrixTaskCard } from './matrix-task-card';
import { updateTaskQuadrant } from '@/app/workspace/actions';
import { toast } from 'sonner';
import type { TaskWithQuadrant, Quadrant } from './types';

interface TaskMatrixProps {
  initialTasks: Record<Quadrant, TaskWithQuadrant[]>;
}

export function TaskMatrix({ initialTasks }: TaskMatrixProps) {
  const [tasks, setTasks] = useState(initialTasks);
  const [activeTask, setActiveTask] = useState<TaskWithQuadrant | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8, // 8px移动后才触发拖拽
      },
    })
  );

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const task = findTaskById(tasks, active.id as string);
    setActiveTask(task);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;

    // 重置拖拽状态
    setActiveTask(null);

    if (!over) return;

    const taskId = active.id as string;
    const newQuadrant = over.id as Quadrant;
    const task = findTaskById(tasks, taskId);

    if (!task || task.quadrant === newQuadrant) return;

    // 乐观更新UI
    const optimisticTasks = moveTaskBetweenQuadrants(
      tasks,
      task,
      task.quadrant,
      newQuadrant
    );
    setTasks(optimisticTasks);

    // 显示提示
    toast.success(getQuadrantChangeMessage(newQuadrant), {
      duration: 2000
    });

    // 调用Server Action更新数据库
    try {
      await updateTaskQuadrant(taskId, newQuadrant);
    } catch (error) {
      // 更新失败，回滚UI
      setTasks(tasks);
      toast.error('更新失败，请重试');
      console.error('Failed to update task quadrant:', error);
    }
  };

  return (
    <div className="task-matrix space-y-4">
      {/* 矩阵头部 */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-white flex items-center gap-2">
          📊 本周任务矩阵
          <span className="text-sm text-gray-400 font-normal">
            ({getTotalTaskCount(tasks)} 项任务)
          </span>
        </h2>
        <div className="text-sm text-gray-400">
          本周: {format(startOfWeek(new Date()), 'MM.dd')} -
          {format(endOfWeek(new Date()), 'MM.dd')}
        </div>
      </div>

      {/* 拖拽上下文 */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(['do-first', 'schedule', 'delegate', 'eliminate'] as Quadrant[]).map(
            (quadrant) => (
              <MatrixQuadrant
                key={quadrant}
                id={quadrant}
                tasks={tasks[quadrant]}
                config={QUADRANT_CONFIG[quadrant]}
              />
            )
          )}
        </div>

        {/* 拖拽预览 */}
        <DragOverlay>
          {activeTask && (
            <MatrixTaskCard task={activeTask} isDragging />
          )}
        </DragOverlay>
      </DndContext>
    </div>
  );
}

// 辅助函数
function findTaskById(
  tasks: Record<Quadrant, TaskWithQuadrant[]>,
  taskId: string
): TaskWithQuadrant | null {
  for (const quadrant of Object.values(tasks)) {
    const task = quadrant.find(t => t.id === taskId);
    if (task) return task;
  }
  return null;
}

function moveTaskBetweenQuadrants(
  tasks: Record<Quadrant, TaskWithQuadrant[]>,
  task: TaskWithQuadrant,
  fromQuadrant: Quadrant,
  toQuadrant: Quadrant
): Record<Quadrant, TaskWithQuadrant[]> {
  return {
    ...tasks,
    [fromQuadrant]: tasks[fromQuadrant].filter(t => t.id !== task.id),
    [toQuadrant]: [...tasks[toQuadrant], { ...task, quadrant: toQuadrant }]
  };
}

function getTotalTaskCount(tasks: Record<Quadrant, TaskWithQuadrant[]>): number {
  return Object.values(tasks).reduce((sum, arr) => sum + arr.length, 0);
}

function getQuadrantChangeMessage(quadrant: Quadrant): string {
  const messages = {
    'do-first': '任务已标记为重要且紧急',
    'schedule': '任务已加入计划安排',
    'delegate': '任务已标记为需快速处理',
    'eliminate': '任务已移至低优先级'
  };
  return messages[quadrant];
}
```

#### 4. 象限组件

```typescript
// app/workspace/components/task-matrix/matrix-quadrant.tsx
'use client';

import { useDroppable } from '@dnd-kit/core';
import { MatrixTaskCard } from './matrix-task-card';
import type { TaskWithQuadrant, QuadrantConfig } from './types';

interface MatrixQuadrantProps {
  id: string;
  tasks: TaskWithQuadrant[];
  config: QuadrantConfig;
}

export function MatrixQuadrant({ id, tasks, config }: MatrixQuadrantProps) {
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <div
      ref={setNodeRef}
      className={`
        matrix-quadrant
        rounded-lg border-2 p-4 min-h-[300px]
        transition-all duration-200
        ${config.bgClass}
        ${config.borderClass}
        ${isOver ? 'border-solid ring-4 ring-opacity-50 scale-[1.02]' : 'border-dashed'}
      `}
    >
      {/* 象限头部 */}
      <div className="quadrant-header mb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-2xl">{config.icon}</span>
            <div>
              <h3 className={`font-semibold ${config.textClass}`}>
                {config.title}
              </h3>
              <p className="text-xs text-gray-400">{config.subtitle}</p>
            </div>
          </div>
          <Badge variant="secondary">{tasks.length}</Badge>
        </div>
        <p className="text-xs text-gray-500 mt-2">{config.hint}</p>
      </div>

      {/* 任务列表 */}
      <div className="space-y-2">
        {tasks.length > 0 ? (
          tasks.map(task => (
            <MatrixTaskCard key={task.id} task={task} />
          ))
        ) : (
          <div className="text-center py-12">
            <p className="text-4xl mb-2">{config.icon}</p>
            <p className={`text-sm ${config.textClass}`}>
              {config.emptyMessage}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
```

#### 5. Server Action更新逻辑

```typescript
// app/workspace/actions.ts
'use server';

import { revalidatePath } from 'next/cache';
import { supabase } from '@/lib/supabase/server';
import type { Quadrant } from './components/task-matrix/types';

// 象限到优先级的映射
const QUADRANT_TO_PRIORITY_MAP: Record<
  Quadrant,
  { priority: string; manual_urgency: boolean }
> = {
  'do-first': { priority: 'urgent', manual_urgency: true },
  'schedule': { priority: 'high', manual_urgency: false },
  'delegate': { priority: 'medium', manual_urgency: true },
  'eliminate': { priority: 'low', manual_urgency: false }
};

/**
 * 更新任务所属象限（通过修改priority和manual_urgency字段）
 */
export async function updateTaskQuadrant(
  taskId: string,
  quadrant: Quadrant
) {
  const updates = QUADRANT_TO_PRIORITY_MAP[quadrant];

  const { error } = await supabase
    .from('tasks')
    .update({
      priority: updates.priority,
      manual_urgency: updates.manual_urgency,
      updated_at: new Date().toISOString()
    })
    .eq('id', taskId);

  if (error) {
    console.error('Failed to update task quadrant:', error);
    throw new Error('更新任务失败');
  }

  // 重新验证工作台页面缓存
  revalidatePath('/workspace');

  return { success: true };
}
```

---

### 数据库Schema调整

#### 新增字段

```sql
-- 在tasks表添加手动紧急标记字段
ALTER TABLE tasks
ADD COLUMN manual_urgency BOOLEAN DEFAULT NULL;

COMMENT ON COLUMN tasks.manual_urgency IS '
  用户手动设置的紧急性标记：
  - NULL: 使用系统自动判断（基于due_date）
  - TRUE: 用户手动标记为紧急
  - FALSE: 用户手动标记为不紧急
';

-- 创建索引优化查询性能
CREATE INDEX idx_tasks_week_matrix
ON tasks(due_date, status, priority)
WHERE status IN ('todo', 'in_progress', 'blocked');

-- 创建部分索引（只索引有截止日期的任务）
CREATE INDEX idx_tasks_upcoming
ON tasks(due_date)
WHERE due_date IS NOT NULL
  AND status NOT IN ('done', 'cancelled');
```

#### 活动追踪表（可选）

```sql
-- 创建活动日志表
CREATE TABLE activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  activity_type VARCHAR(50) NOT NULL,
  subject_type VARCHAR(20) NOT NULL, -- 'task', 'project', 'document'
  subject_id UUID NOT NULL,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 创建索引
CREATE INDEX idx_activity_logs_user_time
ON activity_logs(user_id, created_at DESC);

CREATE INDEX idx_activity_logs_subject
ON activity_logs(subject_type, subject_id);

-- RLS策略
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own activity logs"
ON activity_logs FOR SELECT
TO authenticated
USING (auth.uid() = user_id);
```

---

## 视觉设计系统

### 色彩方案

```typescript
// tailwind.config.ts 扩展
export const MATRIX_COLORS = {
  quadrants: {
    'do-first': {
      primary: '#ef4444',       // red-500
      bg: 'rgba(239, 68, 68, 0.1)',
      border: 'rgba(239, 68, 68, 0.3)',
      hover: 'rgba(239, 68, 68, 0.2)',
      text: 'text-red-500'
    },
    'schedule': {
      primary: '#eab308',       // yellow-500
      bg: 'rgba(234, 179, 8, 0.1)',
      border: 'rgba(234, 179, 8, 0.3)',
      hover: 'rgba(234, 179, 8, 0.2)',
      text: 'text-yellow-500'
    },
    'delegate': {
      primary: '#3b82f6',       // blue-500
      bg: 'rgba(59, 130, 246, 0.1)',
      border: 'rgba(59, 130, 246, 0.3)',
      hover: 'rgba(59, 130, 246, 0.2)',
      text: 'text-blue-500'
    },
    'eliminate': {
      primary: '#6b7280',       // gray-500
      bg: 'rgba(107, 114, 128, 0.1)',
      border: 'rgba(107, 114, 128, 0.3)',
      hover: 'rgba(107, 114, 128, 0.2)',
      text: 'text-gray-500'
    }
  },

  health: {
    healthy: '#10b981',   // green-500
    warning: '#f59e0b',   // amber-500
    danger: '#ef4444'     // red-500
  }
};
```

### 动画效果

```css
/* globals.css */

/* 拖拽时卡片效果 */
.matrix-task-card[data-dragging="true"] {
  transform: scale(1.05) rotate(2deg);
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.3),
              0 10px 10px -5px rgba(0, 0, 0, 0.04);
  opacity: 0.9;
  cursor: grabbing;
  z-index: 50;
  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
}

/* 象限拖拽悬停效果 */
.matrix-quadrant[data-over="true"] {
  animation: pulse-border 1s ease-in-out infinite;
}

@keyframes pulse-border {
  0%, 100% {
    border-opacity: 0.5;
    box-shadow: 0 0 0 0 currentColor;
  }
  50% {
    border-opacity: 1;
    box-shadow: 0 0 0 4px currentColor;
  }
}

/* 任务完成动画 */
@keyframes task-complete {
  0% {
    transform: scale(1);
    opacity: 1;
  }
  50% {
    transform: scale(1.1);
  }
  100% {
    transform: translateX(100%) translateY(-100%) scale(0.8);
    opacity: 0;
  }
}

.task-card-completing {
  animation: task-complete 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
}

/* 健康指示器脉冲 */
.health-indicator-danger {
  animation: health-pulse 2s ease-in-out infinite;
}

@keyframes health-pulse {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.6;
  }
}

/* 新增内容淡入 */
@keyframes fade-in-up {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.animate-fade-in-up {
  animation: fade-in-up 0.4s ease-out;
}
```

---

## 实施计划

### Phase 1: 工作台页面（3天）

#### Day 1: 基础架构 + 重点项目/文档

**目标**: 搭建工作台页面骨架，迁移现有模块

**任务清单**:
- [ ] 创建 `/app/workspace` 路由结构
- [ ] 创建 `page.tsx` 服务器组件
- [ ] 创建 `layout.tsx` 工作台布局
- [ ] 创建 `loading.tsx` 加载骨架屏
- [ ] 创建 `error.tsx` 错误边界
- [ ] 迁移重点项目模块
  - [ ] 复用现有 `FeaturedProjects` 组件
  - [ ] 增加健康状态指示器
  - [ ] 添加快速操作按钮
- [ ] 迁移重点文档模块
  - [ ] 复用现有 `FeaturedDocuments` 组件
  - [ ] 增加快速预览功能
  - [ ] 添加文档分组显示

**验收标准**:
- ✅ 页面可访问，布局正确
- ✅ 重点项目/文档正常显示
- ✅ 服务器组件正确获取数据
- ✅ 加载状态和错误处理正常

---

#### Day 2: 任务矩阵 - 数据层

**目标**: 实现任务矩阵的数据获取和分类逻辑

**任务清单**:
- [ ] 数据库Schema调整
  - [ ] 添加 `manual_urgency` 字段
  - [ ] 创建性能索引
  - [ ] 运行migration
- [ ] 创建数据获取函数
  - [ ] `lib/data/workspace.ts`
  - [ ] `getWeekTasksForMatrix()`
  - [ ] `categorizeTasksByQuadrant()`
- [ ] 创建类型定义
  - [ ] `types/workspace.ts`
  - [ ] `Quadrant`, `TaskWithQuadrant`, `QuadrantConfig`
- [ ] 创建象限配置
  - [ ] `components/task-matrix/quadrant-config.ts`
  - [ ] 定义4个象限的样式和文案

**验收标准**:
- ✅ 数据库migration成功执行
- ✅ 数据获取函数返回正确格式
- ✅ 任务正确分配到象限
- ✅ TypeScript类型检查通过

---

#### Day 3: 任务矩阵 - UI层

**目标**: 实现拖拽交互和UI展示

**任务清单**:
- [ ] 安装依赖
  - [ ] `npm install @dnd-kit/core @dnd-kit/sortable`
- [ ] 创建任务矩阵主组件
  - [ ] `components/task-matrix/index.tsx`
  - [ ] 集成 @dnd-kit
  - [ ] 实现拖拽逻辑
- [ ] 创建象限组件
  - [ ] `components/task-matrix/matrix-quadrant.tsx`
  - [ ] 使用 `useDroppable`
- [ ] 创建任务卡片组件
  - [ ] `components/task-matrix/matrix-task-card.tsx`
  - [ ] 使用 `useDraggable`
- [ ] 创建Server Action
  - [ ] `app/workspace/actions.ts`
  - [ ] `updateTaskQuadrant()`
- [ ] 添加拖拽动画
  - [ ] 拖起/放下效果
  - [ ] 象限高亮
  - [ ] DragOverlay预览

**验收标准**:
- ✅ 拖拽流畅（60fps）
- ✅ 数据更新成功
- ✅ 乐观更新正常工作
- ✅ 错误处理和回滚正常
- ✅ 移动端兼容性测试通过

---

### Phase 2: 洞察页面（2天）

#### Day 4: 项目健康看板 + 活动时间线

**目标**: 实现洞察页面核心数据展示

**任务清单**:
- [ ] 创建 `/app/insights` 路由结构
- [ ] 创建数据获取函数
  - [ ] `lib/data/insights.ts`
  - [ ] `getProjectHealthData()`
  - [ ] `getRecentActivities()`
- [ ] 创建健康度计算逻辑
  - [ ] `lib/health-calculator.ts`
  - [ ] `calculateProjectHealth()`
- [ ] 创建项目健康看板组件
  - [ ] `components/project-health-board/index.tsx`
  - [ ] `project-group-card.tsx`
- [ ] 创建活动时间线组件
  - [ ] `components/activity-timeline/index.tsx`
  - [ ] `activity-item.tsx`
- [ ] 活动统计组件
  - [ ] `activity-stats.tsx`

**验收标准**:
- ✅ 健康度计算准确
- ✅ 项目组正确聚合
- ✅ 时间线按日期分组
- ✅ 统计数据准确

---

#### Day 5: 趋势图表 + 优化

**目标**: 实现趋势可视化，优化性能

**任务清单**:
- [ ] 安装图表库
  - [ ] `npm install recharts`
- [ ] 创建趋势计算函数
  - [ ] `lib/data/insights.ts`
  - [ ] `calculateTrendMetrics()`
- [ ] 创建趋势图表组件
  - [ ] `components/trend-charts/index.tsx`
  - [ ] `task-completion-chart.tsx`
  - [ ] `metrics-calculator.ts`
- [ ] 性能优化
  - [ ] 添加 Suspense边界
  - [ ] 实现数据缓存策略
  - [ ] 优化SQL查询
- [ ] 移动端适配
  - [ ] 响应式布局调整
  - [ ] 图表移动端优化

**验收标准**:
- ✅ 图表渲染正确
- ✅ 趋势计算准确
- ✅ 页面加载速度 < 2s
- ✅ 移动端体验良好

---

### Phase 3: 整合清理（0.5天）

#### Day 6: 收尾

**目标**: 完成迁移，清理旧代码

**任务清单**:
- [ ] 更新导航菜单
  - [ ] 添加"工作台"和"洞察"入口
  - [ ] 设置工作台为默认首页
- [ ] 设置重定向
  - [ ] `/dashboard` → `/workspace`
  - [ ] 更新所有内部链接
- [ ] 删除旧代码
  - [ ] 备份 `app/(dashboard)/page.tsx`
  - [ ] 删除旧仪表盘组件
  - [ ] 清理未使用的类型定义
- [ ] 更新文档
  - [ ] 更新 `CLAUDE.md`
  - [ ] 添加工作台使用说明
  - [ ] 更新路由表
- [ ] E2E测试
  - [ ] 测试工作台完整流程
  - [ ] 测试洞察数据准确性
  - [ ] 测试拖拽所有场景
  - [ ] 测试移动端兼容性

**验收标准**:
- ✅ 所有链接正确跳转
- ✅ 旧代码完全移除
- ✅ 文档已更新
- ✅ E2E测试全部通过

---

### 时间估算总结

| 阶段 | 天数 | 工作量 |
|------|------|--------|
| Phase 1: 工作台 | 3天 | 基础架构 + 任务矩阵 |
| Phase 2: 洞察 | 2天 | 健康看板 + 趋势图表 |
| Phase 3: 整合 | 0.5天 | 清理 + 测试 |
| **总计** | **5.5天** | **约40-50小时** |

---

## 风险与挑战

### 挑战1: 任务量大时的性能

**问题描述**:
当单个象限任务数 > 50时，拖拽可能出现卡顿。

**解决方案**:

#### 方案A: 虚拟滚动

```typescript
import { FixedSizeList } from 'react-window';

function MatrixQuadrant({ tasks }) {
  const TASK_HEIGHT = 100; // 每个任务卡片高度
  const MAX_HEIGHT = 400;  // 象限最大高度

  if (tasks.length > 20) {
    return (
      <FixedSizeList
        height={MAX_HEIGHT}
        itemCount={tasks.length}
        itemSize={TASK_HEIGHT}
        width="100%"
      >
        {({ index, style }) => (
          <div style={style}>
            <MatrixTaskCard task={tasks[index]} />
          </div>
        )}
      </FixedSizeList>
    );
  }

  // 正常渲染
  return tasks.map(task => <MatrixTaskCard key={task.id} task={task} />);
}
```

#### 方案B: 分页加载

```typescript
function MatrixQuadrant({ tasks }) {
  const [page, setPage] = useState(1);
  const TASKS_PER_PAGE = 20;

  const displayedTasks = tasks.slice(0, page * TASKS_PER_PAGE);
  const hasMore = displayedTasks.length < tasks.length;

  return (
    <>
      {displayedTasks.map(task => (
        <MatrixTaskCard key={task.id} task={task} />
      ))}

      {hasMore && (
        <Button onClick={() => setPage(p => p + 1)}>
          加载更多 ({tasks.length - displayedTasks.length} 项)
        </Button>
      )}
    </>
  );
}
```

---

### 挑战2: 移动端拖拽体验

**问题描述**:
触摸屏拖拽可能与滚动手势冲突。

**解决方案**:

#### 移动端改为标签页模式

```typescript
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

function TaskMatrixMobile({ tasks }) {
  return (
    <Tabs defaultValue="do-first" className="w-full">
      <TabsList className="grid w-full grid-cols-4">
        <TabsTrigger value="do-first" className="text-xs">
          🔴 {tasks['do-first'].length}
        </TabsTrigger>
        <TabsTrigger value="schedule" className="text-xs">
          🟡 {tasks['schedule'].length}
        </TabsTrigger>
        <TabsTrigger value="delegate" className="text-xs">
          🔵 {tasks['delegate'].length}
        </TabsTrigger>
        <TabsTrigger value="eliminate" className="text-xs">
          ⚪ {tasks['eliminate'].length}
        </TabsTrigger>
      </TabsList>

      {(['do-first', 'schedule', 'delegate', 'eliminate'] as Quadrant[]).map(
        quadrant => (
          <TabsContent key={quadrant} value={quadrant} className="space-y-2">
            {tasks[quadrant].map(task => (
              <MobileTaskCard
                key={task.id}
                task={task}
                currentQuadrant={quadrant}
                onMoveToQuadrant={(newQuadrant) =>
                  updateTaskQuadrant(task.id, newQuadrant)
                }
              />
            ))}
          </TabsContent>
        )
      )}
    </Tabs>
  );
}

function MobileTaskCard({ task, currentQuadrant, onMoveToQuadrant }) {
  return (
    <div className="task-card">
      {/* 任务内容 */}
      <TaskCardContent task={task} />

      {/* 移动按钮 */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="ghost">
            移动到...
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          {(['do-first', 'schedule', 'delegate', 'eliminate'] as Quadrant[])
            .filter(q => q !== currentQuadrant)
            .map(quadrant => (
              <DropdownMenuItem
                key={quadrant}
                onClick={() => onMoveToQuadrant(quadrant)}
              >
                {QUADRANT_CONFIG[quadrant].icon} {QUADRANT_CONFIG[quadrant].title}
              </DropdownMenuItem>
            ))
          }
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
```

---

### 挑战3: 优先级自动判断准确性

**问题描述**:
系统判断的紧急性可能不符合用户期望。

**解决方案**:

#### 机器学习用户偏好

```typescript
interface UserPreferenceData {
  task_due_days: number;         // 任务距离截止天数
  task_priority: string;          // 任务优先级
  user_marked_urgent: boolean;    // 用户是否标记为紧急
  auto_marked_urgent: boolean;    // 系统是否判断为紧急
  timestamp: Date;
}

/**
 * 追踪用户手动调整行为，学习偏好
 */
async function trackUserPreference(
  taskId: string,
  userQuadrant: Quadrant,
  autoQuadrant: Quadrant
) {
  if (userQuadrant === autoQuadrant) return; // 一致，无需记录

  const task = await getTaskById(taskId);
  const dueDays = differenceInDays(parseISO(task.due_date!), new Date());

  // 记录到数据库
  await supabase.from('user_urgency_preferences').insert({
    user_id: task.created_by,
    task_due_days: dueDays,
    task_priority: task.priority,
    user_marked_urgent: isUrgentQuadrant(userQuadrant),
    auto_marked_urgent: isUrgentQuadrant(autoQuadrant)
  });
}

/**
 * 基于历史偏好调整紧急性阈值
 */
async function getLearnedUrgencyThreshold(userId: string): Promise<number> {
  const { data: preferences } = await supabase
    .from('user_urgency_preferences')
    .select('*')
    .eq('user_id', userId)
    .order('timestamp', { ascending: false })
    .limit(50);

  if (!preferences || preferences.length < 10) {
    return 2; // 默认2天
  }

  // 计算用户通常在多少天前开始标记为紧急
  const urgentPreferences = preferences.filter(p => p.user_marked_urgent);
  const avgDays = urgentPreferences.reduce(
    (sum, p) => sum + p.task_due_days,
    0
  ) / urgentPreferences.length;

  return Math.round(avgDays);
}
```

---

## 创新点总结

### 1. 艾森豪威尔矩阵可视化 ⭐⭐⭐

**创新点**:
- 将时间管理经典理论转化为交互式界面
- 拖拽即决策，操作即思考
- 可视化优先级，减少认知负担

**价值**:
- 用户无需死记任务优先级
- 直观理解任务分布
- 强制用户思考重要性vs紧急性

**参考案例**:
- Notion: Database看板视图
- Todoist: 优先级过滤器
- Height: 自动任务排序

---

### 2. 拖拽即更新架构 ⭐⭐

**创新点**:
- 乐观更新 + Server Action
- 无缝的用户体验
- 错误自动回滚

**技术优势**:
- 利用Next.js 14最新特性
- 服务器组件优先
- 零客户端状态管理库

---

### 3. 职责分离设计 ⭐⭐⭐

**创新点**:
- 工作台 = 行动中心
- 洞察 = 决策中心
- 明确的使用场景

**价值**:
- 减少信息过载
- 提升决策效率
- 符合用户心智模型

---

### 4. 健康度量化系统 ⭐⭐

**创新点**:
- 项目健康分数（0-100）
- 多维度权重计算
- 趋势可视化

**价值**:
- 量化项目风险
- 提前预警问题
- 数据驱动决策

---

### 5. 智能提示系统 ⭐

**创新点**:
- 基于行为模式的建议
- 主动识别低效任务
- 学习用户偏好

**价值**:
- 减少低价值活动
- 优化时间分配
- 持续改进工作流

---

## 附录

### A. 快速参考

#### 路由映射

| 路由 | 页面 | 职责 |
|------|------|------|
| `/workspace` | 工作台 | 行动中心，高频访问 |
| `/insights` | 洞察 | 决策中心，周期回顾 |
| `/dashboard` | 重定向 | → `/workspace` |

#### API端点

| 端点 | 方法 | 功能 |
|------|------|------|
| `/api/workspace/tasks/matrix` | GET | 获取任务矩阵数据 |
| `/api/workspace/tasks/update-quadrant` | POST | 更新任务象限 |
| `/api/insights/health` | GET | 获取项目健康数据 |
| `/api/insights/activities` | GET | 获取活动时间线 |

---

### B. 性能基准

| 指标 | 目标 | 测量方法 |
|------|------|----------|
| 首屏加载 (FCP) | < 1.5s | Lighthouse |
| 最大内容绘制 (LCP) | < 2.5s | Lighthouse |
| 首次输入延迟 (FID) | < 100ms | Chrome DevTools |
| 累积布局偏移 (CLS) | < 0.1 | Lighthouse |
| 拖拽帧率 | 60fps | Performance Monitor |

---

### C. 测试清单

#### 功能测试

- [ ] 工作台页面加载
- [ ] 重点项目展示
- [ ] 任务矩阵拖拽
  - [ ] 拖起任务
  - [ ] 移动到新象限
  - [ ] 放下任务
  - [ ] 数据更新成功
  - [ ] 错误回滚
- [ ] 重点文档展示
- [ ] 洞察页面加载
- [ ] 项目健康看板
- [ ] 活动时间线
- [ ] 趋势图表

#### 兼容性测试

- [ ] Chrome (最新版)
- [ ] Firefox (最新版)
- [ ] Safari (最新版)
- [ ] Edge (最新版)
- [ ] iOS Safari
- [ ] Android Chrome

#### 性能测试

- [ ] Lighthouse分数 > 90
- [ ] 拖拽流畅度测试
- [ ] 大数据量测试（100+任务）
- [ ] 网络慢速模拟

---

### D. 术语表

| 术语 | 英文 | 解释 |
|------|------|------|
| 艾森豪威尔矩阵 | Eisenhower Matrix | 基于重要性和紧急性划分任务的四象限模型 |
| 象限 | Quadrant | 矩阵中的四个区域 |
| 服务器组件 | Server Component | Next.js 14中默认的组件类型，在服务器端渲染 |
| Server Action | Server Action | Next.js 14中的服务器端函数，可从客户端直接调用 |
| 乐观更新 | Optimistic Update | 先更新UI，后台异步同步数据的策略 |
| 重新验证 | Revalidation | 清除缓存，重新获取最新数据 |

---

### E. 参考资源

#### 设计灵感

- [Notion](https://notion.so) - Database多视图切换
- [Height](https://height.app) - 智能任务排序
- [Linear](https://linear.app) - 快速操作设计
- [Superhuman](https://superhuman.com) - 键盘优先交互

#### 技术文档

- [Next.js 14 Documentation](https://nextjs.org/docs)
- [@dnd-kit Documentation](https://docs.dndkit.com)
- [Recharts Documentation](https://recharts.org)
- [Tailwind CSS](https://tailwindcss.com)

#### 理论参考

- 《艾森豪威尔的紧急/重要矩阵》
- 《Getting Things Done》by David Allen
- 《精力管理》by Tony Schwartz

---

## 🎯 下一步行动

1. **评审设计方案** - 确认产品设计和技术方案
2. **准备开发环境** - 安装依赖、配置工具
3. **开始Phase 1** - 创建工作台页面基础架构

---

**版本历史**:
- v1.0 (2025-10-05) - 初始版本

**维护者**: Claude Code
**状态**: ✅ 设计完成，待实施
