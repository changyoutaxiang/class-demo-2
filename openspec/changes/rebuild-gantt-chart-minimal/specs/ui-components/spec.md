## ADDED Requirements

### Requirement: 简约甘特图UI组件
UI组件系统 SHALL 提供简约的甘特图组件，遵循双维度视觉设计规范。

#### Scenario: 组件结构
- **WHEN** 简约甘特图组件渲染时
- **THEN** 包含左侧任务列表（固定200px宽度）
- **AND** 右侧时间轴（自适应宽度）
- **AND** 顶部月份标签
- **AND** 当前日期指示线

#### Scenario: 任务条尺寸规范
- **WHEN** 任务条渲染时
- **THEN** 高度为28px
- **AND** 圆角为6px
- **AND** 内部padding为4px

#### Scenario: 进度条样式
- **WHEN** 任务有进度时
- **THEN** 进度条高度为3px
- **AND** 位于任务条底部
- **AND** 使用深色增加对比度

### Requirement: 双维度视觉表达
甘特图组件 SHALL 清晰区分工程状态和优先级两个维度。

#### Scenario: 主维度表达
- **WHEN** 显示工程状态时
- **THEN** 使用任务条背景色表达
- **AND** 颜色映射遵循项目标准（蓝/绿/灰/红）

#### Scenario: 辅助维度表达
- **WHEN** 显示优先级时
- **THEN** 使用装饰元素表达
- **AND** 紧急优先级显示左侧边框
- **AND** 高优先级显示顶部条纹

### Requirement: 响应式时间轴
甘特图组件 SHALL 智能计算和显示时间范围。

#### Scenario: 时间范围计算
- **WHEN** 组件接收任务数据时
- **THEN** 自动计算最小开始日期前1周
- **AND** 最大结束日期后1周
- **AND** 最小显示范围为当前日期前后1个月

#### Scenario: 时间刻度显示
- **WHEN** 时间轴渲染时
- **THEN** 顶部显示月份标签（14px加粗）
- **AND** 网格线显示周/日边界
- **AND** 当前日期显示红色虚线

### Requirement: 性能优化规范
甘特图组件 SHALL 优化渲染性能和资源使用。

#### Scenario: 纯CSS实现
- **WHEN** 组件渲染时
- **THEN** 避免JavaScript计算开销
- **AND** 使用CSS Grid进行布局
- **AND** 使用CSS变量维护主题一致性

#### Scenario: 固定布局策略
- **WHEN** 组件布局时
- **THEN** 使用固定尺寸避免重排
- **AND** 预先计算时间轴位置
- **AND** 减少动态样式计算

### Requirement: 可访问性支持
甘特图组件 SHALL 提供基础的可访问性功能。

#### Scenario: 语义化标记
- **WHEN** 组件渲染时
- **THEN** 使用合适的ARIA标签
- **AND** 提供文字描述的替代内容

#### Scenario: 键盘导航
- **WHEN** 用户按Tab键时
- **THEN** 任务条可获得焦点
- **AND** 支持Enter键触发点击事件