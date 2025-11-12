# 简约甘特图组件

## 概述

这是一个从零构建的简约甘特图组件，采用纯 React + CSS 实现，无外部库依赖。组件专注于核心可视化功能，提供清晰的双维度信息表达系统。

## 设计原则

1. **简约性** - 只保留最核心、最常用的功能
2. **性能优先** - 避免复杂的第三方库依赖
3. **原生实现** - 使用纯 React + CSS 实现
4. **双维度表达** - 工程状态和优先级独立可视化

## 组件结构

```
components/kanban/
├── SimpleGanttChart.tsx    # 主组件
├── GanttTaskBar.tsx        # 任务条组件
└── GanttTestStories.tsx    # 测试用例

lib/utils/
└── gantt-time-utils.ts     # 时间计算工具函数
```

## 核心功能

### 双维度视觉表达系统

**维度1：工程状态（主色调 - 任务条背景色）**
- 待办：蓝色 `#60a5fa`
- 进行中：绿色 `#10b981`
- 已完成：灰色 `#6b7280`
- 阻塞：红色 `#ef4444`

**维度2：优先级（辅助标识 - 装饰元素）**
- 普通：无额外装饰（默认状态）
- 紧急：左侧3px红色边框 `#dc2626`
- 高优先级：顶部橙色条纹 `#f59e0b`

### 自动时间范围计算

- 智能计算：显示项目最早开始日期前1周，到最晚结束日期后1周
- 最小范围：当前日期前后各1个月
- 时间刻度：月份标签 + 周网格线

### 基础交互

- 悬停效果：任务条轻微放大，显示工具提示
- 点击回调：支持自定义点击事件处理
- 当前日期：红色虚线指示今日位置

## 使用方法

### 基础用法

```tsx
import { SimpleGanttChart } from '@/components/kanban/SimpleGanttChart';

function ProjectDashboard() {
  const tasks = [
    {
      id: '1',
      name: '设计阶段',
      start_date: '2025-11-01',
      due_date: '2025-11-15',
      status: 'in_progress',
      progress: 60,
      priority: 'high'
    }
  ];

  return (
    <SimpleGanttChart
      tasks={tasks}
      onTaskClick={(task) => console.log('点击任务:', task)}
      maxHeight={400}
    />
  );
}
```

### Props 接口

```typescript
interface SimpleGanttChartProps {
  tasks: GanttTask[];           // 任务数据数组
  className?: string;           // 自定义样式类
  onTaskClick?: (task: GanttTask) => void;  // 任务点击回调
  maxHeight?: number;           // 最大高度（默认400px）
}

interface GanttTask {
  id: string;                   // 任务唯一标识
  name: string;                 // 任务名称
  start_date: string;           // 开始日期 (ISO格式)
  due_date: string;             // 结束日期 (ISO格式)
  status: 'planning' | 'todo' | 'in_progress' | 'done' | 'blocked' | 'pending';
  progress?: number;            // 进度百分比 (0-100)
  priority?: 'low' | 'medium' | 'high' | 'urgent';
}
```

## 数据格式要求

任务数据必须包含以下字段：
- `id`: 唯一标识符
- `name`: 任务名称（用于显示）
- `start_date`: 开始日期，格式为 `YYYY-MM-DD`
- `due_date`: 结束日期，格式为 `YYYY-MM-DD`，必须晚于开始日期
- `status`: 任务状态，必须是预定义的6种状态之一

可选字段：
- `progress`: 任务完成进度（0-100）
- `priority`: 任务优先级

## 性能特点

- **零外部依赖**：纯 React + CSS 实现
- **轻量级**：组件代码 < 200 行
- **快速渲染**：无复杂计算，固定布局
- **内存优化**：使用 useMemo 缓存计算结果

## 样式定制

组件使用 Tailwind CSS 类，可以通过以下方式自定义样式：

```css
/* 自定义任务条样式 */
.gantt-task-bar {
  /* 基础样式 */
}

.gantt-task-bar:hover {
  /* 悬停效果 */
}

/* 自定义时间轴样式 */
.gantt-timeline {
  /* 时间轴容器 */
}

.gantt-month-label {
  /* 月份标签 */
}
```

## 测试用例

组件包含完整的测试用例，可通过访问 `/test-gantt` 路径查看：

- 不同状态组合的可视化效果
- 各种优先级的装饰样式
- 空数据状态处理
- 大量任务的性能表现
- 边界情况处理

## 迁移指南

### 从旧版甘特图迁移

1. 移除 `frappe-gantt` 相关代码
2. 替换组件引用：
   ```tsx
   // 旧版
   <FrappeGanttChart tasks={tasks} />

   // 新版
   <SimpleGanttChart tasks={tasks} />
   ```

3. 移除拖拽、缩放等交互相关的回调函数
4. 调整样式类名（如需要）

### 数据兼容性

- 保持现有的任务数据结构
- 新增字段（如 `priority`）为可选
- 无需后端 API 变更

## 最佳实践

1. **数据预处理**：在传入组件前确保日期格式正确
2. **错误处理**：处理无效日期和空数据情况
3. **性能优化**：大量任务时使用虚拟滚动（内置支持）
4. **用户体验**：提供清晰的图例说明

## 已知限制

- 只读可视化，不支持拖拽编辑
- 固定桌面端布局，不响应移动端
- 无复杂依赖关系显示
- 无基线对比功能

## 未来扩展

可能的增强方向：
- 添加任务依赖关系可视化
- 支持里程碑标记
- 增加更多时间视图（季度、年）
- 任务分组和筛选功能

## 维护信息

- **创建时间**：2025-11-12
- **维护者**：项目开发团队
- **状态**：生产环境就绪
- **依赖**：仅依赖 date-fns 进行日期计算

## 相关文件

- `SimpleGanttChart.tsx` - 主组件实现
- `GanttTaskBar.tsx` - 任务条组件
- `gantt-time-utils.ts` - 时间计算工具
- `GanttTestStories.tsx` - 测试用例和演示