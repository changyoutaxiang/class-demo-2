## REMOVED Requirements

### Requirement: 复杂甘特图交互功能
**Reason**: 外部库依赖导致渲染问题，复杂交互增加维护成本
**Migration**: 使用新的简约甘特图组件替代

### Requirement: 拖拽调整任务时间
甘特图组件 SHALL 支持通过拖拽调整任务的开始和结束日期。

#### Scenario: 拖拽更新任务时间
- **WHEN** 用户拖拽任务条
- **THEN** 实时更新任务时间并保存到数据库

#### Scenario: 拖拽取消
- **WHEN** 用户按ESC键或点击外部
- **THEN** 取消拖拽操作并恢复原时间

### Requirement: 甘特图缩放控制
甘特图组件 SHALL 提供日/周/月视图切换功能。

#### Scenario: 切换时间视图
- **WHEN** 用户选择不同的时间视图
- **THEN** 时间轴刻度相应调整

### Requirement: 任务依赖关系显示
甘特图组件 SHALL 可视化显示任务间的依赖关系。

#### Scenario: 显示依赖箭头
- **WHEN** 任务存在前置依赖
- **THEN** 用箭头连接相关任务

## ADDED Requirements

### Requirement: 简约甘特图可视化
甘特图组件 SHALL 提供只读的时间线可视化，支持双维度信息表达。

#### Scenario: 基础任务显示
- **WHEN** 存在包含开始和结束日期的任务
- **THEN** 在时间轴上显示为彩色任务条

#### Scenario: 工程状态颜色映射
- **WHEN** 任务状态为待办时
- **THEN** 任务条显示为蓝色背景

#### Scenario: 工程状态颜色映射
- **WHEN** 任务状态为进行中时
- **THEN** 任务条显示为绿色背景

#### Scenario: 工程状态颜色映射
- **WHEN** 任务状态为已完成时
- **THEN** 任务条显示为灰色背景

#### Scenario: 工程状态颜色映射
- **WHEN** 任务状态为阻塞时
- **THEN** 任务条显示为红色背景

### Requirement: 优先级视觉标识
甘特图组件 SHALL 通过装饰元素表达任务优先级。

#### Scenario: 紧急任务标识
- **WHEN** 任务优先级为紧急时
- **THEN** 任务条左侧显示3px红色边框

#### Scenario: 高优先级标识
- **WHEN** 任务优先级为高时
- **THEN** 任务条顶部显示橙色条纹

### Requirement: 当前日期指示
甘特图组件 SHALL 显示当前日期位置。

#### Scenario: 今日线显示
- **WHEN** 组件加载完成
- **THEN** 在当前日期位置显示红色虚线

### Requirement: 任务进度可视化
甘特图组件 SHALL 在任务条内部显示完成进度。

#### Scenario: 进度条显示
- **WHEN** 任务有进度数据时
- **THEN** 在任务条内部显示进度条

### Requirement: 基础交互支持
甘特图组件 SHALL 提供基础的用户交互。

#### Scenario: 悬停显示信息
- **WHEN** 用户悬停在任务条上
- **THEN** 显示任务名称和日期范围

#### Scenario: 点击回调
- **WHEN** 用户点击任务条时
- **THEN** 触发点击回调函数

## MODIFIED Requirements

### Requirement: 看板视图集成
看板页面 SHALL 集成简约甘特图组件替代复杂甘特图。

#### Scenario: 组件替换
- **WHEN** 用户访问看板页面
- **THEN** 显示新的简约甘特图组件
- **AND** 保持原有数据加载逻辑

#### Scenario: 数据兼容性
- **WHEN** 任务数据包含所需字段（名称、日期、状态、进度）
- **THEN** 甘特图正常渲染
- **AND** 忽略不支持的高级功能字段