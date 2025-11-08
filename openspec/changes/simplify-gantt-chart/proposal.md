# Change: 精简甘特图组件，专注核心功能

## Why

当前甘特图组件过于复杂，包含基线对比、关键路径、依赖关系等高级功能，这些功能：
- 对中小团队实际使用价值不高
- 增加维护成本和性能负担
- 视觉混乱，降低可读性
- 学习曲线陡峭，用户困惑

项目管理的核心需求是：**一眼看懂项目时间分布，快速调整任务时间**。

## What Changes

### 移除功能
- **REMOVED** 基线对比功能（GanttBaselineComparison 组件）
- **REMOVED** 关键路径高亮（isCritical 标记和计算逻辑）
- **REMOVED** 依赖关系箭头（GanttDependency 组件）
- **REMOVED** 环形依赖检测
- **REMOVED** 基线测试面板（BaselineTestPanel）
- **REMOVED** 相关工具函数（gantt-dependencies.ts, gantt-baseline.ts）

### 保留并优化的核心功能
- ✅ 时间刻度轴（自适应周期）
- ✅ 今日标记线（红色竖线）
- ✅ 任务条可视化（状态颜色 + 进度）
- ✅ 拖拽调整日期（优化防抖）
- ✅ 缩放控制（日/周/月）
- ✅ 逾期标记
- ✅ 悬浮 Tooltip（详细信息）

### 新增功能
- **ADDED** 任务分组（按状态/负责人折叠展开）
- **ADDED** 快速筛选（显示/隐藏已完成任务）
- **ADDED** 里程碑标记（菱形图标突出显示）

### 性能优化
- **IMPROVED** 虚拟滚动（任务超过 50 个时启用）
- **IMPROVED** 防抖拖拽更新（减少 API 调用）
- **IMPROVED** 减少 useMemo 过度计算

## Impact

### 受影响的规格
- `specs/kanban/spec.md` - 甘特图需求规格

### 受影响的代码文件

**删除文件** (5个)
```
components/kanban/GanttDependency.tsx
components/kanban/GanttBaselineComparison.tsx
components/kanban/BaselineTestPanel.tsx
lib/utils/gantt-dependencies.ts
lib/utils/gantt-baseline.ts
```

**修改文件** (5个)
```
components/kanban/ProjectGanttChart.tsx    (核心重构)
components/kanban/GanttChartTask.tsx       (简化样式)
components/kanban/GanttMilestone.tsx       (优化视觉)
components/kanban/ZoomControls.tsx         (UI调整)
app/(dashboard)/kanban/page.tsx            (移除基线面板)
```

**新增文件** (3个)
```
components/kanban/GanttTaskGroup.tsx       (分组折叠)
components/kanban/GanttFilter.tsx          (筛选控件)
lib/utils/gantt-grouping.ts                (分组逻辑)
```

### 兼容性影响
- **BREAKING** 移除 `currentBaseline` prop（BaselineData 类型）
- **BREAKING** 移除 `showDependencies` / `showCriticalPath` 状态
- **NON-BREAKING** 保留现有任务数据结构
- **NON-BREAKING** 拖拽交互保持向后兼容

### 用户体验影响
- ✅ 视觉清爽，学习成本降低
- ✅ 性能提升（减少计算和渲染）
- ✅ 更符合团队实际使用习惯
- ⚠️ 失去高级项目管理功能（基线、依赖）
- ℹ️ 未来可通过插件机制重新引入高级功能

## Success Criteria

1. 甘特图加载速度提升 30%（任务数 > 20 时）
2. 代码体积减少 40%（移除 ~500 行代码）
3. 用户反馈：操作更直观（可用性测试）
4. 无性能回退（虚拟滚动优化）

## Migration Plan

### 数据迁移
- 无需数据库迁移（不影响 schema）
- 移除前端 localStorage 中的基线数据（自动清理）

### 代码迁移
1. 标记弃用的 props（发布前 1 个版本）
2. 部署时同步删除无用文件
3. 更新相关测试用例

### 回滚计划
- Git 标签保留旧版本（v1.x）
- 如需恢复高级功能，从 archive 恢复
