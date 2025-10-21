# 项目性能体检报告

## 体检概览
- 日期：2025-10-21
- 环境：Node v22.17.0（darwin arm64）；使用 `.env.local`
- 执行命令：`npm run build`、`npm run analyze`、`npm run benchmark`
- 构建结果：首屏共享 JS 542 kB（`framework-397e42b3d26a3a6a.js` 解析后 697 kB），构建阶段出现 Supabase Edge Runtime 警告
- 基准脚本：`docs/performance-reports/benchmark-1761052130552.json`，用于记录计算层模拟指标

## 当前关键指标
| 指标 | 当前值 | 来源 |
| --- | --- | --- |
| First Load JS | 542 kB | `npm run build` 输出 |
| 最大共享 chunk | 697 kB（framework） | `.next/analyze/client.html` |
| 主要 vendor chunk | 459 kB（`@reactflow`、`@tiptap`、`@supabase`） | `.next/analyze/client.html` |
| Middleware 体积 | 75.3 kB | `npm run build` 输出 |
| Benchmark 算法测试 | 14/14 通过（纯计算） | `npm run benchmark` |

> 注：当前没有真实 RUM 数据，Web Vitals 组件被注释，生产环境缺乏 LCP/FID/CLS 监控。

## 主要性能瓶颈
1. **全局客户端化布局链**  
   `app/layout.tsx` → `PerformanceMonitorProvider`、`QueryProvider`、`AuthProvider` 等导致全部 `(dashboard)` 路由需要一次性 hydration。`contexts/auth-context.tsx` 在客户端请求 Supabase session 并注册监听，增加首屏异步耗时。
2. **工作台数据过量查询**  
   `lib/data/workspace.ts` 在 `getFeaturedProjects` 中一次拉取项目、任务、预算、成员、笔记等所有关系，`WorkspacePage` 强制动态渲染并在客户端过滤，放大数据库延迟与序列化体积。
3. **全局搜索高频数据库压力**  
   `components/layout/global-search.tsx` 在前端串行执行 `projects`、`tasks`、`subtasks` 三个 Supabase 查询，每 300 ms 触发一次；与 UI 组件同包体加载。
4. **大型客户端库直接加载**  
   - `components/knowledge-graph/KnowledgeGraphView.tsx` 同步引入 `reactflow`
   - `app/(dashboard)/test-editor/page.tsx` 直接导入 `@tiptap/react`
   - `week-task-matrix/draggable-matrix.tsx` 即时加载 `@dnd-kit`
   - `components/projects/project-card-neo/index.tsx` 批量引入 20+ `lucide-react` 图标
5. **Edge Middleware 引发回退**  
   `middleware.ts` 在 Edge Runtime 创建 Supabase 客户端，引入 `@supabase/realtime-js` 等 Node API，导致构建警告并增加 TTFB。
6. **顶层副作用阻塞首屏**  
   `ThemeProvider`、`TimezoneProvider`、`PerformanceMonitorProvider` 等在 `useEffect` 内操作 DOM/写 Cookie/启动监控，需延迟或按需执行。

## 优化路线
### 阶段 0（1–2 天）
1. **布局去客户端化**：将 `app/(dashboard)/layout.tsx` 改为服务器组件，按需在子树注入 `AuthProvider`；为 `AuthProvider` 提供 RSC session 初始值，限制 `onAuthStateChange` 的使用范围。
2. **聚合搜索**：为全局搜索改用单一 API/RPC 端点并在服务端并发查询，前端仅消费结果并懒加载 UI。
3. **Edge Middleware 调整**：移除 middleware 中的 Supabase 客户端调用，或将认证逻辑迁移至 Node runtime/API 层，避免 Edge 警告与额外 bundle。
4. **恢复 Web Vitals 监控**：重新启用 `WebVitalsMonitor`，写入节流/防抖以便捕获 LCP/FID/CLS。

### 阶段 1（1–2 周）
1. **瘦身数据接口**：重构 `getFeaturedProjects`/`getWeekTasksForMatrix`，只返回工作台所需字段；评估 Supabase 侧物化视图或缓存。
2. **组件按需加载**：
   - 将 ReactFlow、Tiptap、DnD Kit 迁移至 `next/dynamic` 延迟加载，并拆分至独立 chunk。
   - 从 `ProjectCardNeo` 中去除一次性图标导入，采用映射表按需加载。
3. **common chunk 拆分**：将任务详情相关逻辑拆成多个动态入口，减少公共 chunk 体积。

### 阶段 2（2–4 周）
1. **Streaming 与 SSR 细化**：对高频页面启用 RSC streaming，减少 hydration 区域。
2. **数据缓存层**：为 Supabase API 增加 Cache-Control / PgBouncer，建立请求命中率监控。
3. **UI 组件瘦身**：评估替换 `sonner` 或裁剪 Radix 组合，降低 `ui-components` chunk。
4. **持续监控体系**：建立 performance dashboard，持续跟踪 bundle 体积、Web Vitals 与慢查询。

## 监控与下一步
1. 重新启用并完善 Web Vitals 上报，形成 LCP/FID/CLS 历史数据。
2. 每次优化后运行 `npm run analyze`、`npm run benchmark` 并保存结果，用于对比。
3. 针对 Supabase 关键查询记录执行时间与缓存命中率，优先优化 >200 ms 的慢查询。
4. 将性能相关任务纳入 CI（例如构建体积阈值、关键 chunk 大小告警）。

## 已执行命令与产物
- `npm run build`
- `npm run analyze`
- `npm run benchmark`
- 路径：`docs/performance-reports/benchmark-1761052130552.json`

> 若不需要保留基准 JSON，可删除 `docs/performance-reports` 下的生成文件以免误传仓库。
