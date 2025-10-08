# 项目卡片重构方案

## 一、目标与范围

- **统一组件**：替换 `components/projects/project-card.tsx` 以及工作台 `app/(dashboard)/workspace/components/featured-projects/project-card.tsx`，实现单一新卡片。
- **数据提升**：展示 OKR、关键文档、下一关键任务、预算对标、风险提醒等信息。
- **可扩展性**：组件拆分成头部、OKR/文档区、进度区、提醒区四个子区块，便于后续调整。
- **兼容发布**：保留旧卡片作为回退选项，允许页面通过 props/feature flag 切换。

## 二、数据结构要求

> 以下字段均在 `types/index.ts` / `types/workspace.ts` 中定义，后端字段已就绪。

| 模块 | 字段 | 说明 | 数据来源 |
| ---- | ---- | ---- | -------- |
| 头部 | `name`, `priority`, `status`, `owner` | 项目基础信息，负责人需包含 `name/avatar` | `projects` 表 + 用户缓存 / `UserDisplay` | 
| 头部快捷操作 | `onAddTask`, `onViewDashboard`, `onAIChat`, `onViewNotebook`, `onGenerateReport`, `onToggleFeatured` | 操作入口统一放在右上角 icon | 各页面自行传入 |
| OKR 区 | `okr_objective`, `okr_key_results` | 当前仅支持 1 个 O，1~3 个 KR | `projects.okr_*` JSONB |
| 重点文档区 | `keyDocuments: Array<{title, url, icon?}>` | 未来计划从项目挂载的 Notebook / 资源表获取 | 暂用占位数据 |
| 进度区（任务） | `taskProgress`, `taskCompleted`, `taskTotal` | 活跃任务完成率（排除 planning/pending） | `getProjects()` 计算字段 |
| 进度区（时间） | `timeProgress` | 依据 `start_date` / `estimated_end_date` 计算时间占比 | 组件内部计算 |
| 进度区（预算） | `budgetUsed`, `budgetTotal` | 预算/实际消耗 | `project_budgets` + 任务成本 |
| 下一关键任务 | `nextTask: {title, status, deadline}` | 选取状态为 `in_progress` 且截止日期最近的任务 | 组件接收预处理字段 |
| 提醒区 | `risk_register` | 预留展示项目风险/阻塞 | `projects.risk_register` |

## 三、组件拆分建议

```
components/projects/
  ├── project-card-neo/
  │    ├── index.tsx          // 导出统一入口
  │    ├── Header.tsx         // 名称、负责人、操作按钮
  │    ├── OKRSection.tsx     // O + KR 列表
  │    ├── Documents.tsx      // 重点文档图标列表
  │    ├── Progress.tsx       // 时间/任务/预算进度 + 下一任务
  │    └── Alerts.tsx         // 风险/阻塞信息
  └── transformers.ts         // 将 Project/FeaturedProject 转换为卡片 props
```

- 所有区块使用 Tailwind + shadcn UI 组件，颜色保持 Dark 主题。
- 头像使用 `@/components/ui/avatar`，支持默认/上传。
- 快捷操作按钮统一封装 `QuickActionButton`，接收 icon + tooltip + handler。

## 四、集成计划

1. **数据转换层**：
   - `components/projects/transformers.ts`
   - 提供 `projectToCardProps(project: Project)` / `featuredProjectToCardProps(project: FeaturedProject)`
   - 计算：
     - 时间进度 = (今日 - start) / (estimated_end - start)
     - 下一关键任务 = `tasks` 过滤 `status === 'in_progress'`，按 `due_date` 升序
     - 预算使用 = `actual_cost` / `total_budget`
     - keyDocuments 暂返回空数组

2. **新组件实现**：
   - `ProjectCardNeo` 接收统一 `ProjectCardData` props
   - 支持 `variant: 'default' | 'featured'`，按页面需求切换尺寸
   - 提供 `onClick`（整卡跳转）与各操作回调

3. **页面接入**：
   - 项目列表页 `app/(dashboard)/projects/page.tsx`
     - 暂时并行渲染 `ProjectCardNeo`，通过 config 控制是否显示
   - 工作台 `app/(dashboard)/workspace/.../featured-projects`
     - 使用 `featuredProjectToCardProps` 接口

4. **可回退策略**：
   - 新组件导出时保留旧组件命名（或通过 feature flag）
   - 配置 `NEXT_PUBLIC_USE_PROJECT_CARD_NEO` 控制开关

## 五、待办事项

- [ ] Project 数据转换 helper
- [ ] FeaturedProject 数据转换 helper
- [ ] `ProjectCardNeo` 头部区域实现
- [ ] OKR & 文档区布局
- [ ] 进度区（时间+任务+预算）与下一任务逻辑
- [ ] 风险提醒展示
- [ ] 页面接入与 Feature Flag
- [ ] 单元测试 & Storybook 示例（若可）

