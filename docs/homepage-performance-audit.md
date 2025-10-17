# 首页性能体检与优化规划

## 1. 背景与基线建议
- 现状：主页 `/workspace` 首屏加载感知缓慢，主要症状为首字节延迟高、主线程长任务多、首屏可交互时间晚。
- 建议立即采集基线：
  - 运行 `npm run build` 并记录终端的 `First Load JS` 与 `/workspace` chunk 体积。
  - 运行 `npm run analyze` 打开 Next.js Bundle Analyzer，确认初始包结构。
  - 使用浏览器 Performance/Profiler（禁用缓存、3G/CPU Throttle）记录 TTFB/LCP/INP。
  - 如有真实数据，执行 `npm run test:api-perf` 与 `npm run benchmark`（若本地环境具备 Supabase）确认接口耗时。
  - 保留 Web Vitals 报告，但改用更轻量的传输方式（详见 §3.5）。

## 2. 问题总览

| 优先级 | 症状 | 影响 | 定位 |
| --- | --- | --- | --- |
| 高 | 全局性能监控在生产环境始终启用，频繁计时与轮询 | 主线程额外开销、内存常驻定时器、API 调用钩子开销放大 | `components/providers/performance-monitor-provider.tsx:22`；`lib/performance/monitor.ts:557` |
| 高 | Workspace Server 组件强制动态渲染且一次取回大量联表数据 | 每次访问都命中 Supabase，TTFB 与数据库负载陡增 | `app/(dashboard)/workspace/page.tsx:21`；`lib/data/workspace.ts:80`；`lib/data/workspace.ts:416` |
| 高 | 首页初始 bundle 载入大量重型交互组件与对话框 | 首屏 JS > 400KB（估测），LCP/INP 恶化 | `app/(dashboard)/workspace/components/featured-projects/index.tsx:27`；`components/task/task-detail-dialog.tsx:1`；`components/projects/project-edit-dialog.tsx:1` |
| 中 | DnD 矩阵组件一次性加载 @dnd-kit、密集 console.log | 增加 90KB+ JS、阻塞主线程、拖拽交互冗余日志 | `app/(dashboard)/workspace/components/week-task-matrix/draggable-matrix.tsx:17` |
| 中 | Web Vitals 监控每条指标写入 localStorage 并打印日志 | 同步 IO 阻塞、长列表 JSON parse、console 噪音 | `components/monitoring/WebVitalsMonitor.tsx:89` |
| 中 | 前端时区 Hook 在每个任务卡片中触发 Query 请求 | 额外 API 请求、卡片渲染需等待、React Query 负载增多 | `components/task/unified-task-card.tsx:112`；`lib/hooks/useTimezone.ts:33` |
| 低 | 多处 `router.refresh()` 触发整页刷新、仲裁状态滞后 | 无差别重新渲染，提高服务器负担与闪烁风险 | `app/(dashboard)/workspace/components/featured-projects/index.tsx:128`；`app/(dashboard)/workspace/components/week-task-matrix/draggable-matrix.tsx:150` |

## 3. 详细分析与建议

### 3.1 全局性能监控（高）
- Observed：`PerformanceMonitorProvider` 在生产环境传入 `enabled: true`（`components/providers/performance-monitor-provider.tsx:22`），而 `initPerformanceMonitoring` 默认会启动 `setInterval`、`beforeunload` 监听、Query Cache 订阅（`lib/performance/monitor.ts:557` 起）。
- Impact：所有 TanStack Query 事件和 `usePerformanceMonitor` 组件都要执行额外逻辑，渲染期间多次 `performance.now()`、对象克隆、Map 操作，加剧主线程压力。
- Actions：
  - 生产环境改为默认禁用，或仅在启用 Debug 标志时动态加载。
  - 将 `autoReport`、`beforeunload` 监听限制在开发态。
  - 按需拆分监控，针对 Notebook/性能测试路由懒加载 provider。

### 3.2 Workspace 数据获取（高）
- Observed：Server 组件标记 `force-dynamic`（`app/(dashboard)/workspace/page.tsx:21`），每次请求都执行两条重量级 Supabase 查询。`getFeaturedProjects` 选取 tasks、project_budgets、notebooks 全量字段并做多次 JSON 解析与再计算（`lib/data/workspace.ts:94-280`）。`getWeekTasksForMatrix` 回溯 30 天并向后 7 天抓取所有任务（`lib/data/workspace.ts:418-494`）。
- Impact：数据库响应体积大、CPU 再计算多，TTFB/内存占用高。若 featured 项目或任务多，会线性增长。
- Actions：
  - 评估 Supabase 行为：创建视图或 RPC，仅返回卡片所需字段（id/name/status/...）。
  - 拆分查询并应用缓存：例如对 featured 项目使用 `revalidateTag('featured-projects')`，矩阵使用 `cache()` 包装 + 乐观再验证。
  - 缓存用户信息映射，避免每次访问都 `.in('name', nameOwners)`。
  - 为 `tasks` 表补充索引（`due_date`, `status`, `project_id`），减少扫描。

### 3.3 客户端初始 bundle（高）
- Observed：`FeaturedProjects` 在首屏同步引入 `ProjectCardNeo`、`ProjectEditDialog`、`TaskDetailDialog`、`useMembersStore`（`app/(dashboard)/workspace/components/featured-projects/index.tsx:27-34`），这些模块又级联加载大量 UI/协作/时间统计组件（参见 `components/task/task-detail-dialog.tsx:1-68`、`components/projects/project-card-neo/index.tsx:1-70`）。
- Impact：初始 JS 包含编辑器、时间追踪、协作等非必须逻辑，LCP 推迟且 JS 执行时间长。DevTools 估算仅 `TaskDetailDialog` 就 >130KB（tree-shaken 前）。
- Actions：
  - 使用 `next/dynamic` 为 Project 编辑弹窗、Task 详情对话等稀有交互懒加载；首屏仅渲染卡片骨架。
  - 将 `projectToCardSummary` 放到服务器侧执行后传递轻量 DTO，减少客户端计算。
  - 对 `ProjectCardNeo` 内的高成本图标/组件按需要拆分（如仪表盘、AI 功能按钮改成延迟渲染）。
  - 清理无用 `getErrorMessage` 等类型守卫导入，减少 bundle 尺寸。

### 3.4 拖拽任务矩阵（中）
- Observed：`DraggableMatrix` 同步引入 `@dnd-kit/core`、`differenceInDays`、`toast` 并在拖拽生命周期密集 `console.log`（`app/(dashboard)/workspace/components/week-task-matrix/draggable-matrix.tsx:17-158`）。Matrix 卡片同样使用 `TaskDetailDialog`。
- Impact：@dnd-kit 约 90KB（未 gzip），console.log 在生产仍执行，拖拽结束调用 `router.refresh()` 导致整页刷新。
- Actions：
  - 将 `@dnd-kit` 相关逻辑通过动态导入封装（进入矩阵视口再加载）。
  - 去除生产日志或使用 `process.env.NODE_ENV` 守卫。
  - 拖拽成功后仅局部更新缓存（调用 API 成功时 `startTransition(()=>router.refresh())` 改为通过 React Query/Mutation 更新本地数据）。

### 3.5 Web Vitals 监控（中）
- Observed：每个指标通过 `localStorage.getItem` → `JSON.parse` → `localStorage.setItem`；历史上限 100 条（`components/monitoring/WebVitalsMonitor.tsx:89-107`），同时大量 `console.log` 输出。
- Impact：localStorage 操作为同步阻塞，会延长 Main Thread，尤其在低端设备上显著。日志噪音影响调试。
- Actions：
  - 改为在 `requestIdleCallback` 或 Web Worker 内聚合；或仅在调试命令触发时读取。
  - 生产环境发送指标至后端/Analytics，避免写 localStorage。
  - 清除生产日志。

### 3.6 时区 Hook 重复请求（中）
- Observed：每个任务卡调用 `useTimezone`（`components/task/unified-task-card.tsx:112`），该 Hook 使用 React Query GET `/api/settings/timezone`（`lib/hooks/useTimezone.ts:33-58`）。
- Impact：首屏需等待额外 API，返回前卡片无法计算紧迫度；若请求失败则多次重试。
- Actions：
  - 后端在 Server 组件统一计算 `currentTimezone` 并经 props 传入卡片。
  - 或在 Auth Provider 中一次性预取时区并写入 Context，避免列表重复请求。

### 3.7 其它观察（低）
- `router.refresh()` 在多个交互中直接触发全页刷新，可改为 React Query `invalidateQueries` 等更细粒度刷新。
- 跨组件复用 `console.warn`、`console.error`；生产环境建议用埋点替代或折叠。
- `bundle-analysis-report.json` 显示 score=55，说明已有历史优化需求，可结合本次计划更新报告。

## 4. 优化路线图

### 阶段 0：验证基线（0.5 天）
1. 运行 `npm run build`, `npm run analyze` 记录现状。
2. 浏览器 Performance + Lighthouse（桌面与移动 profile 各 1 次）。
3. 整理 Web Vitals 历史（若可用）作为对比。

### 阶段 1：快速止损（1~2 天）
1. 关闭生产环境的 `PerformanceMonitorProvider` instrumentation；保留 dev 调试入口。
2. Web Vitals 改为“采样 + 懒记录”，移除同步 localStorage 与生产日志。
3. 删除 Matrix 中的 console.log，拖拽成功路径停止 `router.refresh()`。

### 阶段 2：首屏瘦身（2~4 天）
1. 为 `ProjectEditDialog`、`TaskDetailDialog` 等交互 Lazy load，并提供骨架/占位。
2. 将 Task/Project 卡片所需数据预裁剪：在 `getFeaturedProjects` 中只选择卡片字段，复杂计算下放给数据库或预处理层。
3. 拆分 `@dnd-kit` 组件动态导入；没有任务时仅渲染空态，避免加载拖拽逻辑。
4. 时区信息改为服务端注入，移除卡片中的 `useTimezone` API 请求。

### 阶段 3：架构优化（1~2 周）
1. 评估 `workspace` 页面是否可改用 `revalidateTag` + 手动刷新（高实时区域用 Action 推送）。
2. 对 Supabase 查询建立专用 RPC（聚合预算、任务统计），减少 Node 端二次计算。
3. 将性能监控与 Web Vitals 上传后台统一处理，提供仪表盘（可复用 `app/(dashboard)/performance-dashboard` 功能）。
4. 梳理 `quick-performance-fix.sh` 脚本内的动态导入方案，纳入正式代码并文档化。

## 5. 验收指标与持续监控
- 目标指标：
  - TTFB < 600ms（SSR 响应）
  - LCP < 2.5s，CLS < 0.1，INP < 200ms（移动端优先）
  - `/workspace` First Load JS < 350KB（gzip）
  - Supabase 查询：`getFeaturedProjects` 响应 < 200ms，`getWeekTasksForMatrix` 响应 < 150ms
- 验收流程：
  1. 每个阶段完成后 rerun `npm run build`/Lighthouse，对比分数。
  2. 在生产或预发环境重复浏览器实际测试。
  3. 通过日志/观测平台确认错误率、慢查询减少。
- 持续监控：
  - 将 Web Vitals/Performance Monitor 输出接入现有告警（如 Slack/飞书）。
  - 周期性执行 `npm run benchmark` 并记录 `performance-report.json`，作为回归基准。
