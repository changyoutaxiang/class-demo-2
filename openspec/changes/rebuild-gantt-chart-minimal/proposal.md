# Change: 重建简约甘特图组件 - 从零实现双维度可视化

## Why

现有的甘特图组件（包括简化版本）存在根本性问题：
- **外部库依赖**：使用 `frappe-gantt` 库导致渲染问题和性能瓶颈
- **过度复杂**：即使简化版本仍保留拖拽、缩放等不必要的交互功能
- **视觉混乱**：多维度信息（状态、优先级、进度）混合表达，缺乏清晰的视觉层次
- **维护困难**：第三方库的样式覆盖和兼容性问题持续存在

用户核心需求很简单：**一眼看懂项目时间分布和任务状态**，不需要复杂的项目管理功能。

## What Changes

### 架构重构
- **REMOVED** 完全移除 `frappe-gantt` 库依赖
- **REMOVED** 删除所有现有甘特图组件文件（5个组件 + 3个工具函数）
- **ADDED** 从零构建原生 React + CSS 实现
- **ADDED** 引入双维度视觉表达系统

### 双维度设计系统
**维度1：工程状态（主色调 - 任务条背景）**
- 待办：蓝色 `#60a5fa`（冷色调，表示未启动）
- 进行中：绿色 `#10b981`（暖色调，表示活跃）
- 已完成：灰色 `#6b7280`（中性色，表示结束）
- 阻塞：红色 `#ef4444`（警示色，表示问题）

**维度2：优先级（辅助标识 - 装饰元素）**
- 普通：无额外装饰（默认状态）
- 紧急：左侧3px红色边框 `#dc2626`
- 高优先级：顶部橙色条纹 `#f59e0b`

### 极简功能集
**保留核心功能**
- ✅ 任务时间可视化（自动计算时间范围）
- ✅ 双维度状态表达（工程状态+优先级）
- ✅ 当前日期指示线
- ✅ 任务进度显示（内部进度条）

**移除所有交互**
- **REMOVED** 拖拽调整日期功能
- **REMOVED** 缩放控制（日/周/月切换）
- **REMOVED** 复杂的工具提示
- **REMOVED** 任务分组和筛选

**新增简约交互**
- **ADDED** 悬停显示基础信息（任务名+日期）
- **ADDED** 点击回调（供外部处理）

### 性能优化
- **IMPROVED** 纯CSS实现，无JavaScript计算开销
- **IMPROVED** 固定布局，避免复杂的动态计算
- **IMPROVED** 单一职责组件，易于测试和维护

## Impact

### 受影响的规格
- `specs/kanban/spec.md` - 看板视图规格（移除甘特图复杂功能要求）
- `specs/ui-components/spec.md` - UI组件规格（新增简约甘特图组件标准）

### 受影响的代码文件

**删除文件** (8个)
```
components/kanban/FrappeGanttChart.tsx        (外部库依赖)
components/kanban/ProjectGanttChart.tsx       (复杂实现)
components/kanban/GanttChartTask.tsx          (任务条组件)
components/kanban/GanttMilestone.tsx          (里程碑组件)
components/kanban/ZoomControls.tsx            (缩放控制)
components/kanban/GanttDependency.tsx         (依赖关系)
components/kanban/GanttBaselineComparison.tsx (基线对比)
lib/utils/gantt-*.ts                          (所有甘特图工具函数)
```

**新增文件** (3个)
```
components/kanban/SimpleGanttChart.tsx        (核心组件)
components/kanban/GanttTaskBar.tsx            (任务条组件)
lib/utils/gantt-time-utils.ts                 (时间计算工具)
```

**修改文件** (2个)
```
app/(dashboard)/kanban/page.tsx               (替换组件引用)
package.json                                  (移除 frappe-gantt 依赖)
```

### 兼容性影响
- **BREAKING** 完全移除旧的甘特图API和属性
- **BREAKING** 移除所有拖拽、缩放相关的回调函数
- **NON-BREAKING** 保持任务数据结构兼容
- **NON-BREAKING** 保持组件外部接口简单

### 用户体验影响
- ✅ 加载速度提升50%（移除外部库和复杂计算）
- ✅ 视觉清爽，信息层次清晰
- ✅ 零学习成本，直观易懂
- ⚠️ 失去高级交互功能（拖拽、缩放）
- ℹ️ 只读可视化，编辑功能移至任务详情

## Success Criteria

1. **性能指标**：组件加载时间 < 100ms（任务数 < 50）
2. **代码质量**：组件代码 < 200 行，工具函数 < 100 行
3. **用户体验**：用户能在一眼内理解项目时间分布
4. **维护性**：零第三方依赖，纯React实现
5. **兼容性**：支持现有任务数据结构，无需后端变更

## Migration Plan

### 第一阶段：清理旧代码
1. 移除所有现有甘特图组件文件
2. 卸载 `frappe-gantt` npm 包
3. 清理相关样式和工具函数

### 第二阶段：实现新组件
1. 实现时间计算工具函数
2. 构建任务条组件（支持双维度表达）
3. 集成简约甘特图主组件
4. 添加到看板页面

### 第三阶段：验证和优化
1. 测试不同任务数量和状态组合
2. 验证性能指标达成
3. 收集用户反馈

### 回滚计划
- Git保留完整历史记录，可随时回退
- 新组件采用不同文件名，避免冲突
- 功能开关控制（必要时可禁用新组件）