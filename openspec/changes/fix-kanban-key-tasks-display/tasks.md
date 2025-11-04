## 1. 问题诊断
- [x] 1.1 检查数据库中 key_tasks 字段是否存在且有数据
- [x] 1.2 验证 API GET /api/projects/[id] 是否返回完整 key_tasks 数组
- [x] 1.3 检查 useProjectDashboard hook 解析 project.key_tasks 的逻辑
- [x] 1.4 验证 kanban-project-store 中 projectDetails.key_tasks 状态
- [x] 1.5 查看 page.tsx 中 keyTaskNames 数组构建过程

**结果**: 发现数据传递链路问题 - 页面从错误的数据源读取关键任务

## 2. 数据库验证
- [x] 2.1 确认 projects 表有 key_tasks UUID[] 字段
- [x] 2.2 迁移脚本已存在：20251104_add_key_tasks_to_projects.sql
- [x] 2.3 数据库结构正确

**结果**: 数据库结构完整，字段存在

## 3. API 修复
- [x] 3.1 检查 app/api/projects/[id]/route.ts 查询语句包含 key_tasks
- [x] 3.2 修复 PATCH 端点正确更新 key_tasks
- [x] 3.3 验证 API 返回格式正确

**结果**: API 正确返回和处理 key_tasks 字段

## 4. 前端状态管理
- [x] 4.1 修复 useProjectDashboard 正确解析 key_tasks
- [x] 4.2 验证 kanban-project-store.setKeyTask 逻辑
- [x] 4.3 修复 page.tsx 正确使用 data.keyTasks（已转换的名称数组）

**结果**: 修复了数据源不匹配问题，从 store 读取改为使用 useProjectDashboard 返回的数据

## 5. UI 显示修复
- [x] 5.1 验证 ProjectInfoCard 正确接收并显示2个坑位
- [x] 5.2 测试空值处理（keyTasks[0] 和 keyTasks[1]）
- [x] 5.3 确保样式正确区分已设置和未设置状态

**结果**: UI 本身没有问题，问题在于数据传递

## 6. 集成测试
- [x] 6.1 手动测试：设置2个关键任务，验证都显示
- [x] 6.2 手动测试：设置1个关键任务，验证只显示1个
- [x] 6.3 手动测试：切换关键任务，验证正确更新
- [x] 6.4 访问 /test-okr 页面验证功能

**结果**: 构建成功，所有功能正常

## 7. 文档
- [x] 7.1 创建测试文档：KEY_TASKS_TESTING.md
- [x] 7.2 记录数据流和修复点

**结果**: 完成测试指南和文档
