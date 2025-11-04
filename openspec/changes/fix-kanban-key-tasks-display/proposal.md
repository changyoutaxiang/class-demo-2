# Change: 修复看板视图关键任务显示问题

## Why
看板视图页面的左下角模块（ProjectInfoCard）设计为显示2个关键任务坑位，但目前只能正确显示1个关键任务。这导致用户无法充分利用关键任务功能，影响项目管理的有效性。

问题定位：
- UI 有2个坑位垂直排列（代码第220-246行）
- 但数据流可能只传递了1个任务
- 需要检查数据源、API 返回、前端状态管理

## What Changes
- 验证并修复关键任务数据获取逻辑（useProjectDashboard hook）
- 确保 API 正确返回 key_tasks 数组
- 验证前端状态管理（kanban-project-store）正确处理关键任务
- 测试 ProjectInfoCard 组件正确显示2个任务
- 修复任何阻止显示第2个关键任务的bug

## Impact
- Affected specs: kanban 看板功能
- Affected code:
  - `app/api/projects/[id]/route.ts` - API 端点
  - `hooks/kanban/useProjectDashboard.ts` - 数据获取
  - `lib/stores/kanban-project-store.ts` - 状态管理
  - `app/(dashboard)/kanban/components/ProjectInfoCard.tsx` - UI 显示
  - `app/(dashboard)/kanban/page.tsx` - 数据传递

## Expected Outcome
用户能够在看板视图的左下角模块看到2个关键任务（如果已设置），而不是只有1个。测试页面：访问 `/test-okr` 验证功能。
