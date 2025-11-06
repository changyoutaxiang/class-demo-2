# 变更：删除看板视图甘特图组件

## 为什么
当前的甘特图组件存在以下问题：
1. 功能基础，仅显示时间轴和任务进度，缺乏交互性
2. 性能开销大，渲染复杂的时间轴网格
3. 代码耦合度高，与看板视图紧密集成
4. 用户反馈显示使用率低，价值不明确

需要完全移除现有实现，为后续重构预留空间。

## 什么会改变
- **删除甘特图组件**：移除 `components/kanban/GanttChart.tsx` 和 `components/kanban/GanttChartTask.tsx`
- **删除占位符**：移除 `app/(dashboard)/kanban/components/GanttPlaceholder.tsx`
- **删除适配器**：移除 `lib/adapters/gantt-adapter.ts`
- **移除引用**：从 `app/(dashboard)/kanban/page.tsx` 中移除甘特图相关代码
- **删除类型**：从 `types/index.ts` 中移除 `GanttTask` 类型定义
- **清理导入**：移除 `gantt-task-react` 依赖（如果仅用于甘特图）

## 影响范围
- **受影响的功能**：
  - 看板视图页面中的甘特图显示区域
  - 项目任务时间轴可视化

- **影响的代码文件**：
  - `components/kanban/GanttChart.tsx`
  - `components/kanban/GanttChartTask.tsx`
  - `app/(dashboard)/kanban/components/GanttPlaceholder.tsx`
  - `app/(dashboard)/kanban/components/index.ts`
  - `lib/adapters/gantt-adapter.ts`
  - `types/index.ts`
  - `app/(dashboard)/kanban/page.tsx`
  - `package.json`（可能需要移除依赖）

- **不会影响的功能**：
  - 看板卡片视图
  - 任务管理（增删改查）
  - OKR 系统
  - 项目信息展示

## 风险评估
- **低风险**：甘特图是独立功能模块，删除不会影响核心任务管理流程
- **无数据丢失**：仅删除 UI 组件和类型定义，不涉及数据库变更
- **可回滚**：删除操作简单，后续重构时可快速恢复

## 后续计划
甘特图删除后，将进行重构：
1. 评估用户需求和使用场景
2. 设计新的甘特图方案（可能基于现有库或完全重写）
3. 优化性能和用户体验
4. 以独立模块形式重新集成

## 验证步骤
- [x] 提案创建
- [ ] 验证通过
- [ ] 执行删除任务
- [ ] 测试看板页面正常显示
- [ ] 确认无 TypeScript 编译错误
- [ ] 清理归档
