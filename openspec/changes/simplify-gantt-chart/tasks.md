# 实施任务清单

## 阶段 1: 准备和清理 (删除复杂功能)

### 1.1 删除基线相关代码
- [ ] 1.1.1 删除 `components/kanban/GanttBaselineComparison.tsx`
- [ ] 1.1.2 删除 `components/kanban/BaselineTestPanel.tsx`
- [ ] 1.1.3 删除 `lib/utils/gantt-baseline.ts`
- [ ] 1.1.4 从 `app/(dashboard)/kanban/page.tsx` 移除 BaselineTestPanel 引用
- [ ] 1.1.5 从 `app/(dashboard)/kanban/page.tsx` 移除 currentBaseline 状态管理
- [ ] 1.1.6 清理相关类型定义 (BaselineData)

### 1.2 删除依赖关系相关代码
- [ ] 1.2.1 删除 `components/kanban/GanttDependency.tsx`
- [ ] 1.2.2 删除 `lib/utils/gantt-dependencies.ts`
- [ ] 1.2.3 从 `components/kanban/ProjectGanttChart.tsx` 移除依赖关系计算
- [ ] 1.2.4 从 `components/kanban/ProjectGanttChart.tsx` 移除环形依赖检测
- [ ] 1.2.5 移除 showDependencies 状态和控制按钮

### 1.3 删除关键路径相关代码
- [ ] 1.3.1 从 `components/kanban/ProjectGanttChart.tsx` 移除 showCriticalPath 状态
- [ ] 1.3.2 从 `components/kanban/ProjectGanttChart.tsx` 移除关键路径按钮
- [ ] 1.3.3 从 `components/kanban/GanttChartTask.tsx` 移除 isCritical 样式
- [ ] 1.3.4 从 `components/kanban/GanttChartTask.tsx` 移除关键路径图标 (⚡)
- [ ] 1.3.5 从 `components/kanban/GanttMilestone.tsx` 移除 isCritical prop

---

## 阶段 2: 核心组件重构和优化

### 2.1 精简 ProjectGanttChart 组件
- [ ] 2.1.1 移除所有已删除功能的导入语句
- [ ] 2.1.2 简化 state 管理 (只保留 zoom)
- [ ] 2.1.3 移除 baselineComparisons 和 taskDependencyInfo 计算
- [ ] 2.1.4 清理控制栏 UI (只保留缩放控制)
- [ ] 2.1.5 简化任务渲染逻辑 (移除基线和关键路径判断)
- [ ] 2.1.6 优化 useMemo 使用 (减少不必要的计算)
- [ ] 2.1.7 更新 Props 接口 (移除 currentBaseline)

### 2.2 优化 GanttChartTask 组件
- [ ] 2.2.1 移除 isCritical prop 和相关类型
- [ ] 2.2.2 简化任务条样式类 (移除关键路径 ring)
- [ ] 2.2.3 清理 Tooltip 内容 (移除关键路径提示)
- [ ] 2.2.4 优化任务条颜色方案 (更清晰的对比度)
- [ ] 2.2.5 改进紧急任务标记 (红点脉动效果)
- [ ] 2.2.6 **添加防抖优化**: 拖拽更新使用 debounce (300ms)

### 2.3 优化 GanttMilestone 组件
- [ ] 2.3.1 移除 isCritical prop
- [ ] 2.3.2 改进菱形图标设计 (更突出)
- [ ] 2.3.3 优化颜色和阴影效果
- [ ] 2.3.4 添加悬浮动画

### 2.4 调整 ZoomControls 组件
- [ ] 2.4.1 优化按钮布局 (更紧凑)
- [ ] 2.4.2 改进视觉样式 (与整体风格一致)

---

## 阶段 3: 新增功能实现

### 3.1 任务分组功能
- [ ] 3.1.1 创建 `lib/utils/gantt-grouping.ts`
  - [ ] 实现按状态分组逻辑 (groupByStatus)
  - [ ] 实现按负责人分组逻辑 (groupByAssignee)
  - [ ] 实现扁平化展开逻辑 (flattenGroups)
- [ ] 3.1.2 创建 `components/kanban/GanttTaskGroup.tsx`
  - [ ] 实现分组头部组件 (可折叠)
  - [ ] 添加展开/收起动画
  - [ ] 显示分组统计 (任务数/进度)
  - [ ] 支持键盘导航 (Enter/Space)
- [ ] 3.1.3 在 ProjectGanttChart 中集成分组
  - [ ] 添加分组模式选择 (状态/负责人/无)
  - [ ] 管理折叠状态 (useState)
  - [ ] 渲染分组任务列表
  - [ ] 保存分组偏好到 localStorage

### 3.2 快速筛选功能
- [ ] 3.2.1 创建 `components/kanban/GanttFilter.tsx`
  - [ ] 实现"隐藏已完成"切换开关
  - [ ] 实现"只看逾期"切换开关
  - [ ] 实现"只看关键任务"切换开关
  - [ ] 添加清除所有筛选按钮
- [ ] 3.2.2 在 ProjectGanttChart 中集成筛选
  - [ ] 添加筛选状态管理
  - [ ] 实现任务筛选逻辑
  - [ ] 更新任务计数显示
  - [ ] 保存筛选偏好到 localStorage

### 3.3 里程碑优化
- [ ] 3.3.1 改进里程碑识别逻辑 (GanttAdapter)
- [ ] 3.3.2 优化菱形图标设计
  - [ ] 使用 SVG 自定义形状
  - [ ] 添加渐变色填充
  - [ ] 添加悬浮放大效果
- [ ] 3.3.3 里程碑标签优化
  - [ ] 自动避让重叠
  - [ ] 支持长文本折行
  - [ ] 添加图标标识 (🏁)

---

## 阶段 4: 性能优化

### 4.1 虚拟滚动实现
- [ ] 4.1.1 评估依赖库 (react-window vs @tanstack/react-virtual)
- [ ] 4.1.2 安装并配置 @tanstack/react-virtual
- [ ] 4.1.3 在 ProjectGanttChart 中集成虚拟滚动
  - [ ] 计算可视区域高度
  - [ ] 实现动态行高 (支持分组)
  - [ ] 优化滚动性能
- [ ] 4.1.4 添加虚拟滚动阈值判断 (50个任务)
- [ ] 4.1.5 测试大数据集性能 (100+ 任务)

### 4.2 拖拽防抖优化
- [ ] 4.2.1 在 useGanttInteractions 中添加 debounce
- [ ] 4.2.2 优化 handleDragMove 性能
  - [ ] 使用 requestAnimationFrame
  - [ ] 限制更新频率 (16ms)
- [ ] 4.2.3 优化 API 调用
  - [ ] 拖拽结束时才保存 (300ms debounce)
  - [ ] 添加乐观更新
  - [ ] 错误时回滚

### 4.3 减少计算开销
- [ ] 4.3.1 审计所有 useMemo 依赖项
- [ ] 4.3.2 移除过度使用的 useMemo (简单计算)
- [ ] 4.3.3 优化 timeScale 生成算法
- [ ] 4.3.4 缓存 tasksWithDates 排序结果
- [ ] 4.3.5 使用 React.memo 包裹子组件

---

## 阶段 5: 测试和文档

### 5.1 单元测试
- [ ] 5.1.1 测试 gantt-grouping.ts 分组逻辑
- [ ] 5.1.2 测试 GanttFilter 组件
- [ ] 5.1.3 测试 GanttTaskGroup 折叠展开
- [ ] 5.1.4 更新现有测试 (移除基线/依赖相关)

### 5.2 集成测试
- [ ] 5.2.1 测试拖拽调整日期 (防抖验证)
- [ ] 5.2.2 测试分组模式切换
- [ ] 5.2.3 测试筛选功能
- [ ] 5.2.4 测试虚拟滚动 (大数据集)

### 5.3 性能测试
- [ ] 5.3.1 基准测试: 20个任务加载时间
- [ ] 5.3.2 基准测试: 100个任务加载时间
- [ ] 5.3.3 测试拖拽帧率 (Chrome DevTools)
- [ ] 5.3.4 测试内存占用 (前后对比)
- [ ] 5.3.5 验证 30% 性能提升目标

### 5.4 视觉回归测试
- [ ] 5.4.1 截图对比: 任务条样式
- [ ] 5.4.2 截图对比: 里程碑显示
- [ ] 5.4.3 截图对比: 控制栏布局
- [ ] 5.4.4 截图对比: 空状态提示

### 5.5 文档更新
- [ ] 5.5.1 更新组件 JSDoc 注释
- [ ] 5.5.2 更新 README (移除高级功能说明)
- [ ] 5.5.3 添加新功能使用指南
  - [ ] 分组功能说明
  - [ ] 筛选功能说明
  - [ ] 里程碑设置方法
- [ ] 5.5.4 更新 CHANGELOG

---

## 阶段 6: 清理和发布

### 6.1 代码清理
- [ ] 6.1.1 删除未使用的 import
- [ ] 6.1.2 清理控制台日志
- [ ] 6.1.3 格式化代码 (npm run lint -- --fix)
- [ ] 6.1.4 检查 TypeScript 类型错误
- [ ] 6.1.5 移除死代码 (未引用的函数)

### 6.2 依赖清理
- [ ] 6.2.1 检查是否有未使用的 npm 包
- [ ] 6.2.2 更新 package.json (如果需要)
- [ ] 6.2.3 运行 npm audit 修复安全问题

### 6.3 最终验证
- [ ] 6.3.1 完整运行 npm run build
- [ ] 6.3.2 验证 bundle size 减少
- [ ] 6.3.3 在开发环境测试所有功能
- [ ] 6.3.4 验证 Success Criteria (4 项指标)

### 6.4 提交和发布
- [ ] 6.4.1 Git commit (遵循 Conventional Commits)
- [ ] 6.4.2 更新版本号 (package.json)
- [ ] 6.4.3 创建 Git tag (v2.0.0)
- [ ] 6.4.4 推送到远程仓库
- [ ] 6.4.5 部署到生产环境
- [ ] 6.4.6 监控错误日志 (Sentry)

---

## 预估工时

| 阶段 | 预估时间 | 优先级 |
|------|---------|--------|
| 阶段 1: 准备和清理 | 2-3 小时 | P0 |
| 阶段 2: 核心重构 | 3-4 小时 | P0 |
| 阶段 3: 新增功能 | 5-6 小时 | P1 |
| 阶段 4: 性能优化 | 4-5 小时 | P1 |
| 阶段 5: 测试和文档 | 3-4 小时 | P0 |
| 阶段 6: 清理和发布 | 1-2 小时 | P0 |
| **总计** | **18-24 小时** | - |

## 风险和依赖

### 风险
1. 虚拟滚动集成复杂度 (可能需要调整布局)
2. 防抖优化可能影响拖拽手感 (需要微调参数)
3. 用户习惯改变 (移除高级功能可能引起反馈)

### 缓解措施
1. 先在小范围测试虚拟滚动
2. 提供拖拽灵敏度配置选项
3. 发布前进行用户访谈和可用性测试

### 依赖项
- 无外部团队依赖
- 需要 @tanstack/react-virtual (已在 package.json)
- 向后兼容任务数据结构
