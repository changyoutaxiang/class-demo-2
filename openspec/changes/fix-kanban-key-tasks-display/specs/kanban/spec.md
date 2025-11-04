## MODIFIED Requirements
### Requirement: 关键任务显示功能
看板视图页面的 ProjectInfoCard 组件 SHALL 正确显示2个关键任务坑位。

#### Scenario: 显示2个已设置的关键任务
- **GIVEN** 用户已设置2个关键任务
- **WHEN** 查看看板视图页面
- **THEN** 左下角模块显示2个坑位，包含任务名称和蓝色图钉图标

#### Scenario: 显示1个已设置的关键任务
- **GIVEN** 用户已设置1个关键任务
- **WHEN** 查看看板视图页面
- **THEN** 左下角模块显示：
  - 坑位1：显示任务名称和蓝色实心图钉
  - 坑位2：显示"待设定"和蓝色空心图钉

#### Scenario: 显示0个已设置的关键任务
- **GIVEN** 用户未设置任何关键任务
- **WHEN** 查看看板视图页面
- **THEN** 左下角模块显示2个坑位，都显示"待设定"和空心图钉

## ADDED Requirements
### Requirement: 关键任务数据完整性
系统 SHALL 确保关键任务数据从数据库到UI的完整传递链路。

#### Scenario: API 返回完整数据
- **WHEN** 前端请求项目详情
- **THEN** API 返回包含完整 key_tasks 数组（0-2个UUID）的项目数据

#### Scenario: 状态管理正确同步
- **WHEN** 用户标记或取消标记关键任务
- **THEN** 乐观更新立即反映在 UI，同时持久化到数据库

#### Scenario: 2个关键任务上限
- **WHEN** 用户尝试标记第3个任务为关键任务
- **THEN** 系统拒绝该操作，保持最多2个关键任务
