# Change: 在看板页面集成甘特图功能

## Why
用户希望在看板视图页面中查看项目甘特图，以获得更直观的项目进度和时间轴视图。当前看板页面在第193行有一个 `GanttPlaceholder` 组件显示"功能开发中"，需要替换为实际的甘特图组件。

用户已准备好甘特图组件代码（位于 `/Users/wangdong/Desktop/项目管理 new/project-manager/甘特图组件` 目录），包含：
- 完整的甘特图组件实现
- 拖拽调整功能
- 任务依赖关系
- 时间轴缩放
- 进度展示

## What Changes

### 1. 迁移甘特图组件
- 将甘特图组件代码从 `/Users/wangdong/Desktop/项目管理 new/project-manager/甘特图组件` 迁移到项目组件目录
- 创建甘特图组件：`components/kanban/GanttChart.tsx`
- 创建甘特图任务项组件：`components/kanban/GanttChartTask.tsx`

### 2. 数据适配
- 实现数据转换函数：将数据库任务转换为甘特图格式
- 映射字段：`start_date` → `start`，`end_date` → `end`
- 处理任务进度、依赖关系、任务状态
- 支持子任务显示

### 3. 看板页面集成
- 替换 `GanttPlaceholder` 组件为实际的 `GanttChart` 组件
- 传递项目任务数据
- 保持响应式设计
- 维持现有的卡片布局和样式

### 4. 交互功能
- 支持拖拽调整任务时间
- 支持展开/折叠子任务
- 支持时间轴缩放（+/-按钮）
- 显示当前日期红线
- 任务进度条显示

### 5. 类型安全
- 使用已有的 `GanttTask` 接口（types/index.ts:225）
- 创建适配器函数类型定义
- 确保 TypeScript 类型安全

## Impact
- **Affected specs**: kanban 看板功能
- **Affected code**:
  - `app/(dashboard)/kanban/page.tsx` - 替换占位符组件
  - `app/(dashboard)/kanban/components/GanttPlaceholder.tsx` - 标记为deprecated或删除
  - `components/kanban/GanttChart.tsx` - 新增甘特图主组件
  - `components/kanban/GanttChartTask.tsx` - 新增甘特图任务项组件
  - `lib/adapters/gantt-adapter.ts` - 新增数据适配器
  - `types/index.ts` - 确认 GanttTask 接口兼容性

## Expected Outcome
用户能够在看板页面看到完整的项目甘特图，包含：
- 所有项目任务的时间轴视图
- 任务依赖关系可视化
- 可拖拽调整的任务条
- 任务进度和子任务展示
- 响应式设计，适配各种屏幕尺寸

## Technical Considerations

### 性能优化
- 使用 `dynamic import` 延迟加载甘特图组件
- 大型项目任务列表的虚拟化渲染（如果需要）
- 避免不必要的重渲染

### 用户体验
- 保持与现有看板页面设计风格一致
- 确保甘特图与任务看板的视觉协调
- 添加加载状态和空状态处理

### 数据同步
- 任务拖拽调整后同步到数据库
- 乐观更新 UI，失败时回滚
- 与现有任务管理 API 集成

## Testing Strategy
- 验证甘特图正确显示项目任务
- 测试拖拽调整任务时间
- 测试子任务展开/折叠
- 测试响应式布局
- 测试任务依赖关系显示
