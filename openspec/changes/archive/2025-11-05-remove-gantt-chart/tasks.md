# 任务清单：删除看板视图甘特图组件

## 1. 删除甘特图组件文件
- [ ] 1.1 删除 `components/kanban/GanttChart.tsx`
- [ ] 1.2 删除 `components/kanban/GanttChartTask.tsx`

## 2. 删除占位符组件
- [ ] 2.1 删除 `app/(dashboard)/kanban/components/GanttPlaceholder.tsx`
- [ ] 2.2 更新 `app/(dashboard)/kanban/components/index.ts`（移除 GanttPlaceholder 导出）

## 3. 删除数据适配器
- [ ] 3.1 删除 `lib/adapters/gantt-adapter.ts`

## 4. 更新类型定义
- [ ] 4.1 从 `types/index.ts` 中移除 `GanttTask` 类型和相关类型
- [ ] 4.2 检查是否需要移除其他甘特图相关类型

## 5. 移除页面引用
- [ ] 5.1 从 `app/(dashboard)/kanban/page.tsx` 中移除 `GanttPlaceholder` 的导入和使用
- [ ] 5.2 清理页面布局，确保删除甘特图后布局正常

## 6. 清理依赖项（可选）
- [ ] 6.1 检查 `package.json` 中的 `gantt-task-react` 依赖
- [ ] 6.2 如果仅用于甘特图，移除该依赖
- [ ] 6.3 运行 `npm uninstall gantt-task-react`（如果适用）

## 7. 验证和测试
- [ ] 7.1 运行 TypeScript 编译检查 (`npm run build`)
- [ ] 7.2 启动开发服务器验证看板页面正常
- [ ] 7.3 检查是否有未清理的甘特图引用

## 8. 清理代码注释（可选）
- [ ] 8.1 移除相关注释和 TODO
- [ ] 8.2 更新相关文档（如有）

## 完成条件
所有任务标记为 `[x]` 且：
- 无 TypeScript 编译错误
- 看板页面正常显示
- 无残留的甘特图相关代码引用
